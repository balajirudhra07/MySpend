import {
  BookOpen,
  CarTaxiFront,
  Coffee,
  Cross,
  Film,
  Fuel,
  Gem,
  Gift,
  Home,
  IceCreamCone,
  Layers,
  Milk,
  Pill,
  Plane,
  ShoppingBag,
  ShoppingBasket,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Store,
  Tag,
  Trophy,
  UtensilsCrossed,
  Wine,
  Wrench,
} from 'lucide-react';

interface CategoryIconProps {
  name: string;
  className?: string;
}

export function CategoryIcon({ name, className = 'w-5 h-5' }: CategoryIconProps) {
  switch (name) {
    case 'ShoppingBasket':
      return <ShoppingBasket className={className} />;
    case 'Store':
      return <Store className={className} />;
    case 'Milk':
      return <Milk className={className} />;
    case 'IceCreamCone':
      return <IceCreamCone className={className} />;
    case 'ShoppingCart':
      return <ShoppingCart className={className} />;
    case 'Gem':
      return <Gem className={className} />;
    case 'Trophy':
      return <Trophy className={className} />;
    case 'Wine':
      return <Wine className={className} />;
    case 'CarTaxiFront':
      return <CarTaxiFront className={className} />;
    case 'Fuel':
      return <Fuel className={className} />;
    case 'UtensilsCrossed':
      return <UtensilsCrossed className={className} />;
    case 'Pill':
      return <Pill className={className} />;
    case 'Cross':
      return <Cross className={className} />;
    case 'ShoppingBag':
      return <ShoppingBag className={className} />;
    case 'Film':
      return <Film className={className} />;
    case 'Home':
      return <Home className={className} />;
    case 'Plane':
      return <Plane className={className} />;
    case 'Layers':
      return <Layers className={className} />;
    case 'Coffee':
      return <Coffee className={className} />;
    case 'BookOpen':
      return <BookOpen className={className} />;
    case 'Gift':
      return <Gift className={className} />;
    case 'Smartphone':
      return <Smartphone className={className} />;
    case 'Wrench':
      return <Wrench className={className} />;
    case 'Sparkles':
      return <Sparkles className={className} />;
    default:
      return <Tag className={className} />;
  }
}
