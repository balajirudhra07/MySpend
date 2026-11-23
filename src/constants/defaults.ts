export interface PredefinedCategoryDef {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export const PREDEFINED_CATEGORIES: PredefinedCategoryDef[] = [
  { id: 'cat_grocery', name: 'Grocery', icon: 'ShoppingBasket', color: '#16a34a' },
  { id: 'cat_pettikadai', name: 'Pettikadai', icon: 'Store', color: '#059669' },
  { id: 'cat_dairy', name: 'Dairy', icon: 'Milk', color: '#0ea5e9' },
  { id: 'cat_ice_cream', name: 'Ice Cream', icon: 'IceCreamCone', color: '#ec4899' },
  { id: 'cat_dmart', name: 'D-Mart', icon: 'ShoppingCart', color: '#2563eb' },
  { id: 'cat_jewels', name: 'Jewels', icon: 'Gem', color: '#d97706' },
  { id: 'cat_sports', name: 'Sports', icon: 'Trophy', color: '#ea580c' },
  { id: 'cat_tasmac', name: 'TASMAC', icon: 'Wine', color: '#9333ea' },
  { id: 'cat_cabs', name: 'Cabs', icon: 'CarTaxiFront', color: '#eab308' },
  { id: 'cat_petrol', name: 'Petrol', icon: 'Fuel', color: '#dc2626' },
  { id: 'cat_restaurant', name: 'Restaurant', icon: 'UtensilsCrossed', color: '#f97316' },
  { id: 'cat_medical', name: 'Medical', icon: 'Pill', color: '#14b8a6' },
  { id: 'cat_hospital', name: 'Hospital', icon: 'Cross', color: '#e11d48' },
  { id: 'cat_shopping', name: 'Shopping', icon: 'ShoppingBag', color: '#6366f1' },
  { id: 'cat_entertainment', name: 'Entertainment', icon: 'Film', color: '#8b5cf6' },
  { id: 'cat_household', name: 'Household', icon: 'Home', color: '#65a30d' },
  { id: 'cat_travel', name: 'Travel', icon: 'Plane', color: '#0284c7' },
  { id: 'cat_others', name: 'Others', icon: 'Layers', color: '#64748b' },
];

export interface DefaultMerchantRule {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
}

export const DEFAULT_MERCHANT_RULES: DefaultMerchantRule[] = [
  { id: 'mer_dmart', name: 'D-Mart', categoryId: 'cat_dmart', categoryName: 'D-Mart' },
  { id: 'mer_indian_oil', name: 'Indian Oil', categoryId: 'cat_petrol', categoryName: 'Petrol' },
  { id: 'mer_aavin', name: 'Aavin', categoryId: 'cat_dairy', categoryName: 'Dairy' },
  { id: 'mer_bharat_petroleum', name: 'Bharat Petroleum', categoryId: 'cat_petrol', categoryName: 'Petrol' },
  { id: 'mer_hpcl', name: 'HP Petrol', categoryId: 'cat_petrol', categoryName: 'Petrol' },
  { id: 'mer_apollo_pharmacy', name: 'Apollo Pharmacy', categoryId: 'cat_medical', categoryName: 'Medical' },
  { id: 'mer_uber', name: 'Uber', categoryId: 'cat_cabs', categoryName: 'Cabs' },
  { id: 'mer_ola', name: 'Ola', categoryId: 'cat_cabs', categoryName: 'Cabs' },
  { id: 'mer_swiggy', name: 'Swiggy', categoryId: 'cat_restaurant', categoryName: 'Restaurant' },
  { id: 'mer_zomato', name: 'Zomato', categoryId: 'cat_restaurant', categoryName: 'Restaurant' },
  { id: 'mer_arun_ice_cream', name: 'Arun Icecreams', categoryId: 'cat_ice_cream', categoryName: 'Ice Cream' },
];

export const CUSTOM_CATEGORY_PALETTE = [
  '#15803d',
  '#0d9488',
  '#2563eb',
  '#7c3aed',
  '#db2777',
  '#ea580c',
  '#ca8a04',
  '#4f46e5',
];

export const CUSTOM_CATEGORY_ICONS = [
  'Tag',
  'ShoppingBag',
  'Coffee',
  'BookOpen',
  'Gift',
  'Smartphone',
  'Wrench',
  'Sparkles',
];
