// A stand-in for the store's order system. Session 4 only needs something the
// lookupOrder tool can read; swap this for a real API call later.
//
// In production, also check that the order belongs to the signed-in customer
// before returning it. Here every order is visible to everyone.

export type OrderStatus =
  "processing" | "shipped" | "delivered" | "cancelled" | "refunded"

export type Order = {
  orderId: string
  status: OrderStatus
  placedOn: string
  items: { name: string; quantity: number; unitPrice: number }[]
  total: number
  currency: "USD"
  carrier?: string
  trackingNumber?: string
  estimatedDelivery?: string
  deliveredOn?: string
  note?: string
}

const ORDERS: Order[] = [
  {
    orderId: "4411",
    status: "delivered",
    placedOn: "2026-11-20",
    items: [{ name: "Wireless keyboard", quantity: 1, unitPrice: 59 }],
    total: 59,
    currency: "USD",
    carrier: "UPS",
    trackingNumber: "1Z999AA10123456784",
    deliveredOn: "2026-11-25",
    note: "Payment was captured twice; the second charge is pending reversal.",
  },
  {
    orderId: "7710",
    status: "delivered",
    placedOn: "2026-11-28",
    items: [{ name: "Ceramic mug", quantity: 2, unitPrice: 14 }],
    total: 28,
    currency: "USD",
    carrier: "USPS",
    trackingNumber: "9400111899223197428490",
    deliveredOn: "2026-12-03",
  },
  {
    orderId: "8023",
    status: "shipped",
    placedOn: "2026-12-04",
    items: [
      { name: "Running shoes", quantity: 1, unitPrice: 120 },
      { name: "Sports socks (3 pack)", quantity: 1, unitPrice: 15 },
    ],
    total: 135,
    currency: "USD",
    carrier: "FedEx",
    trackingNumber: "771234567890",
    estimatedDelivery: "2026-12-11",
  },
  {
    orderId: "9150",
    status: "processing",
    placedOn: "2026-12-08",
    items: [{ name: "Desk lamp", quantity: 1, unitPrice: 42 }],
    total: 42,
    currency: "USD",
    estimatedDelivery: "2026-12-15",
  },
  {
    orderId: "5532",
    status: "cancelled",
    placedOn: "2026-11-15",
    items: [{ name: "Backpack", quantity: 1, unitPrice: 75 }],
    total: 75,
    currency: "USD",
    note: "Cancelled by the customer; refund issued on 2026-11-16.",
  },
]

export function findOrder(orderId: string): Order | undefined {
  return ORDERS.find((order) => order.orderId === orderId)
}
