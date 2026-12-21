import { handleRequest } from "@randyrand/worker";
import { createD1Store } from "@randyrand/worker/d1-store";

type Env = {
  DB: D1Database;
  RECEIPT_SIGNING_KEY?: string;
};

export const onRequest: PagesFunction<Env> = async (context) => {
  return handleRequest(context.request, {
    RECEIPT_SIGNING_KEY: context.env.RECEIPT_SIGNING_KEY,
    store: createD1Store(context.env.DB),
  });
};