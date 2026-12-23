export const SHOP = {
  name: "Adarsh Saree Ghar",
  tagline: "Fixed Rate, Sabse Kam Daam",
  owner: "Mr. Parmod Yadav",
  address: "Atraith Bazar, Azamgarh, Uttar Pradesh 276142",
  mobile: "9839856832",
  upiId: "9517463487@axl",
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent("Adarsh Saree Ghar, Atraith Bazar, Azamgarh, Uttar Pradesh 276142"),
};

export const CATEGORIES = [
  "Saree",
  "Wedding Saree",
  "Lehenga",
  "Burkha",
  "Ladies Wear",
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface Product {
  id: string;
  name: string;
  category: string;
  description: string;
  image_url: string | null;
  mrp: number;
  price: number;
  stock: number;
  active: boolean;
  created_at?: string;
}

export interface Settings {
  id: number;
  delivery_charge: number;
  free_delivery_above: number;
  announcement: string;
}

export interface OrderItem {
  id?: string;
  product_id: string | null;
  product_name: string;
  unit_price: number;
  quantity: number;
}

export interface Order {
  id: string;
  order_code: string;
  customer_name: string;
  mobile: string;
  address: string;
  pincode: string;
  delivery_type: "delivery" | "pickup";
  payment_method: "upi" | "cod";
  subtotal: number;
  delivery_charge: number;
  total: number;
  status: string;
  payment_verified: boolean;
  upi_txn_id: string | null;
  courier_company: string | null;
  tracking_id: string | null;
  created_at: string;
  order_items?: OrderItem[];
}

export const ORDER_STATUSES = [
  "New Order",
  "Confirmed",
  "Packed",
  "Shipped",
  "Out for Delivery",
  "Delivered",
  "Ready for Pickup",
  "Picked Up",
  "Cancelled",
];

export function rupees(n: number): string {
  return "₹" + Number(n || 0).toLocaleString("en-IN");
}

export function upiLink(amount: number, orderCode: string): string {
  const params = new URLSearchParams({
    pa: SHOP.upiId,
    pn: SHOP.name,
    am: amount.toFixed(2),
    cu: "INR",
    tn: `Order ${orderCode} - ${SHOP.name}`,
  });
  return `upi://pay?${params.toString()}`;
}
