/**
 * A small library for the orders of a shop.
 *
 * مكتبة صغيرة لإدارة طلبات المتجر، ومعها `OrderStore` لحفظ الطلبات.
 *
 * - الخطوة الأولى: أنشئ المخزن.
 * - الخطوة الثانية: أضف الطلب.
 *
 * The word مرحبا means hello.
 *
 * > الاقتباس يبدأ من اليمين.
 * @packageDocumentation
 */

/**
 * Finds an order. يبحث عن طلب.
 *
 * `findOrder` تبحث عن الطلب برقمه.
 * @param id رقم الطلب
 */
export function findOrder(id: number): string {
    return String(id);
}
