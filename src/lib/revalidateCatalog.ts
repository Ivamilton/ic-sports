import { revalidatePath, revalidateTag } from "next/cache";
import { PRODUCTS_CACHE_TAG } from "@/lib/getProducts";

export function revalidateCatalog() {
  revalidateTag(PRODUCTS_CACHE_TAG, { expire: 0 });
  revalidatePath("/", "layout");
  revalidatePath("/api/produtos");
}
