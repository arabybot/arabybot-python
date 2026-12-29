/**
 * مكتبة صغيرة لإدارة طلبات المتجر.
 *
 * `OrderStore` يحفظ الطلبات ويرجعها حسب رقمها. ابدأ من {@link OrderStore} ثم اقرأ {@link findOrder}.
 *
 * ## خطوات البداية
 *
 * 1. أنشئ مخزنًا جديدًا باستخدام `new OrderStore()`.
 * 2. أضف طلبًا.
 * 3. اقرأ الطلب برقمه.
 *
 * > [!NOTE]
 * > الأرقام تبدأ من 1.
 *
 * > الاقتباس يبدأ من اليمين.
 *
 * | الحقل | النوع |
 * | --- | --- |
 * | `id` | رقم |
 * | `total` | مبلغ |
 *
 * An English paragraph stays from left to right.
 * @packageDocumentation
 */

/** حالة الطلب. */
export enum OrderStatus {
    /** جديد */
    New = "new",
    /** تم الشحن */
    Shipped = "shipped",
}

/** طلب واحد من المتجر. */
export interface Order<TItem = string> {
    /** رقم الطلب */
    readonly id: number;
    /** المنتجات */
    items: TItem[];
    /** الحالة، انظر {@link OrderStatus} */
    status?: OrderStatus;
}

/** الصنف الأساسي لكل المخازن. */
export abstract class BaseStore<K, V> {
    protected data = new Map<K, V>();
    /** عدد العناصر */
    get size(): number {
        return this.data.size;
    }
}

/**
 * مخزن الطلبات.
 *
 * @example
 * ```ts
 * const store = new OrderStore();
 * store.add({ id: 1, items: ["قهوة"] });
 * ```
 */
export class OrderStore extends BaseStore<number, Order<string>> {
    /**
     * `add` تضيف طلبًا إلى المخزن.
     * @param order الطلب الجديد
     * @param replace هل يستبدل الطلب القديم إن كان له الرقم نفسه؟
     * @returns عدد الطلبات بعد الإضافة
     * @throws خطأ إذا كان الرقم مستخدمًا
     * @deprecated استخدم {@link findOrder} مع مخزن جديد
     */
    add(order: Order<string>, replace = false): number {
        if (this.data.has(order.id) && !replace) throw new Error("used");
        this.data.set(order.id, order);
        return this.size;
    }
}

/**
 * يبحث عن طلب برقمه.
 * @typeParam T نوع المنتج
 * @param store المخزن
 * @param id رقم الطلب
 * @returns الطلب، أو `undefined` إن لم يوجد
 * @see {@link OrderStore.add}
 */
export function findOrder<T>(store: BaseStore<number, Order<T>>, id: number): Order<T> | undefined {
    return (store as any).data.get(id);
}
