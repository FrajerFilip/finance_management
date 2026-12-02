import {
  Baby,
  Beer,
  Bike,
  BookOpen,
  Briefcase,
  Bus,
  Car,
  CircleHelp,
  Coffee,
  Coins,
  Dumbbell,
  Gem,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Key,
  Laptop,
  Lightbulb,
  Music,
  Package,
  PawPrint,
  PiggyBank,
  Plane,
  Repeat,
  Shield,
  Shirt,
  ShoppingCart,
  Smartphone,
  Target,
  Ticket,
  TrainFront,
  TrendingUp,
  Tv,
  Umbrella,
  Utensils,
  UtensilsCrossed,
  Wrench,
  type LucideIcon,
} from "lucide-react";

/**
 * Ikony kategorií a cílů. V datech se ukládá klíč (např. "cart"); starší data
 * z Fáze 1–3 mají emoji, která se sem mapují, takže není potřeba migrace.
 */
export const ICONS: Record<string, LucideIcon> = {
  utensils: Utensils,
  cart: ShoppingCart,
  restaurant: UtensilsCrossed,
  delivery: Bike,
  home: Home,
  key: Key,
  energy: Lightbulb,
  bus: Bus,
  train: TrainFront,
  car: Car,
  ticket: Ticket,
  tv: Tv,
  health: HeartPulse,
  shirt: Shirt,
  book: BookOpen,
  gift: Gift,
  package: Package,
  briefcase: Briefcase,
  wrench: Wrench,
  trending: TrendingUp,
  coins: Coins,
  coffee: Coffee,
  beer: Beer,
  paw: PawPrint,
  baby: Baby,
  plane: Plane,
  gym: Dumbbell,
  phone: Smartphone,
  target: Target,
  beach: Umbrella,
  laptop: Laptop,
  study: GraduationCap,
  gem: Gem,
  shield: Shield,
  music: Music,
  piggy: PiggyBank,
  repeat: Repeat,
};

const EMOJI: Record<string, string> = {
  "🍽️": "utensils", "🍽": "utensils", "🛒": "cart", "🍝": "restaurant", "🛵": "delivery", "🏠": "home", "🔑": "key",
  "💡": "energy", "🚌": "bus", "🚇": "train", "🚗": "car", "🎉": "ticket", "📺": "tv", "💊": "health", "👕": "shirt",
  "📚": "book", "🎁": "gift", "📦": "package", "💼": "briefcase", "🧰": "wrench", "📈": "trending", "💰": "coins",
  "☕": "coffee", "🍺": "beer", "🐶": "paw", "👶": "baby", "✈️": "plane", "🏋️": "gym", "📱": "phone", "🎯": "target",
  "🏖️": "beach", "💻": "laptop", "🎓": "study", "💍": "gem", "🛡️": "shield", "🎸": "music", "🚲": "delivery", "🔁": "repeat",
};

export function iconKey(icon: string | undefined | null): string {
  if (!icon) return "package";
  if (ICONS[icon]) return icon;
  return EMOJI[icon] ?? EMOJI[icon.replace(/️/g, "")] ?? "package";
}

/** Ikona kategorie / cíle v barvě textu (barva kategorie je jen tečka nebo graf). */
export function CatIcon({ icon, size = 18, className = "" }: { icon?: string | null; size?: number; className?: string }) {
  const I = icon === "?" ? CircleHelp : (ICONS[iconKey(icon)] ?? Package);
  return <I size={size} strokeWidth={1.5} className={className} aria-hidden />;
}

/** Ikona v kulatém neutrálním poli – jednotná šířka ve všech řádcích. */
export function IconBox({ icon, size = 40 }: { icon?: string | null; size?: number }) {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted" style={{ width: size, height: size }}>
      <CatIcon icon={icon} />
    </span>
  );
}

export const CATEGORY_ICON_CHOICES = ["utensils", "cart", "restaurant", "delivery", "home", "key", "energy", "bus", "train", "car", "ticket", "tv", "health", "shirt", "book", "gift", "package", "coffee", "beer", "paw", "baby", "plane", "gym", "phone", "briefcase", "wrench", "trending", "coins"];
export const GOAL_ICON_CHOICES = ["target", "beach", "car", "home", "laptop", "phone", "study", "gem", "baby", "paw", "shield", "plane", "music", "delivery", "gift", "piggy"];
