"use server";
import { Payment } from "@prisma/client";
import prisma from "@/lib/db";
import {
  FetchParams,
  CreateParams,
  DeleteParams,
  UpdateParams,
} from "../../package/src/index";

function isDate(obj: any) {
  return obj instanceof Date && !isNaN(obj as any);
}

const MAX_RETRIES = 3;
const RETRY_DELAY = 2000;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function withRetry<T>(fn: () => Promise<T>, retries = MAX_RETRIES): Promise<T> {
  let lastError: Error | undefined;
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (e: any) {
      lastError = e;
      if (e.code && /^(23|22|42|26|0A|40)[0-9A-Z]{3}$/.test(e.code)) throw e;
      if (i < retries - 1) {
        await sleep(RETRY_DELAY * (i + 1));
      }
    }
  }
  throw lastError;
}

export async function onFetch(obj: FetchParams) {
  const pageSize = obj.pagination?.pageSize ?? 20;
  const pageIndex = obj.pagination?.pageIndex ?? 0;

  const sorting =
    obj.sorting?.map((sort) => {
      return { [sort.id]: sort.desc ? "desc" : "asc" };
    }) || [];

  const filters =
  obj.columnFilters?.map((filter) => {
    if (
      typeof filter.value === "number" ||
      typeof filter.value === "boolean"
    ) {
      return {
        [filter.id]: {
          equals: filter.value,
        },
      };
    } else if (typeof filter.value === "string") {
      const transformedValue = filter.value
        .toLowerCase()
        .split(" ")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
      return {
        [filter.id]: {
          contains: `%${transformedValue}%`,
        },
      };
    } else if (isDate(filter.value)) {
      return {
        [filter.id]: {
          gte: filter.value,
        },
      };
    }
  }) || [];

  const hasFilters = filters.length > 0;

  // queries run in parallel; without filters the total equals the full count
  const [allDataCount, filteredCount, payments] = await Promise.all([
    prisma.payment.count(),
    hasFilters
      ? prisma.payment.count({
          where: {
            AND: filters as any,
          },
        })
      : Promise.resolve(null),
    prisma.payment.findMany({
      take: pageSize,
      skip: pageIndex * pageSize,
      orderBy: sorting.length > 0 ? sorting : [{ id: "asc" }],
      where: {
        AND: filters as any,
      },
    }),
  ]);

  const total = filteredCount ?? allDataCount;

  return {
    list: payments,
    total,
    allDataCount,
  };
}

export async function onCreate(data: CreateParams<Payment>) {
  await withRetry(() =>
    prisma.payment.create({
      data: data as any,
    })
  );
}

export async function onDelete(data: DeleteParams<number>) {
  await withRetry(() =>
    prisma.payment.deleteMany({
      where: {
        id: {
          in: [data].flat().map((d) => d.id),
        },
      },
    })
  );
}

export async function onUpdate(data: UpdateParams<Payment>) {
  await withRetry(() =>
    prisma.payment.update({
      where: {
        id: data.id,
      },
      data: data as any,
    })
  );
}
