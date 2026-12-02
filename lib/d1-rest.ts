type D1QueryResult<T = Record<string, unknown>> = {
  results: T[];
  success: boolean;
  meta?: { changes?: number; last_row_id?: number; duration?: number };
};

type D1ApiResult<T = Record<string, unknown>> = {
  success: boolean;
  errors?: Array<{ message?: string }>;
  result?: D1QueryResult<T>[];
};

type Statement = {
  sql: string;
  params: unknown[];
  bind: (...values: unknown[]) => Statement;
  first: <T = Record<string, unknown>>() => Promise<T | null>;
  all: <T = Record<string, unknown>>() => Promise<D1QueryResult<T>>;
  run: () => Promise<D1QueryResult>;
};

function config() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !databaseId || !token) {
    throw new Error("O banco D1 ainda não está configurado neste ambiente.");
  }
  return { accountId, databaseId, token };
}

async function query<T>(sql: string, params: unknown[] = []): Promise<D1QueryResult<T>> {
  const { accountId, databaseId, token } = config();
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ sql, params }),
      cache: "no-store",
    },
  );
  const payload = await response.json() as D1ApiResult<T>;
  if (!response.ok || !payload.success || !payload.result?.[0]?.success) {
    const detail = payload.errors?.map((item) => item.message).filter(Boolean).join("; ");
    throw new Error(detail || "Não foi possível consultar o banco D1.");
  }
  return payload.result[0];
}

function statement(sql: string, initialParams: unknown[] = []): Statement {
  const current = { sql, params: initialParams };
  return {
    sql,
    params: initialParams,
    bind(...values) {
      current.params = values;
      return statement(current.sql, current.params);
    },
    async first<T>() {
      const result = await query<T>(current.sql, current.params);
      return result.results[0] ?? null;
    },
    all<T>() {
      return query<T>(current.sql, current.params);
    },
    run() {
      return query(current.sql, current.params);
    },
  };
}

export const db = {
  prepare(sql: string) {
    return statement(sql);
  },
  async batch(statements: Statement[]) {
    const { accountId, databaseId, token } = config();
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ batch: statements.map(({ sql, params }) => ({ sql, params })) }),
        cache: "no-store",
      },
    );
    const payload = await response.json() as D1ApiResult;
    if (!response.ok || !payload.success || payload.result?.some((item) => !item.success)) {
      const detail = payload.errors?.map((item) => item.message).filter(Boolean).join("; ");
      throw new Error(detail || "Não foi possível concluir o lote no banco D1.");
    }
    return payload.result ?? [];
  },
};
