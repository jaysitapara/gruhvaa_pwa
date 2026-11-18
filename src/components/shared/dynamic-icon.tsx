import {
  Armchair, Bath, Blocks, BookOpen, Brush, Camera, ChefHat, Component, DoorOpen, Droplets, Fan, Frame, Gem, Hammer, Home, Image as ImageIcon,
  Lamp, LampCeiling, Layers, LayoutGrid, Leaf, Lightbulb, Megaphone, Palette, PanelsTopLeft, Plug, Ruler, Sofa, Sparkles, SwatchBook, Wrench, Zap, Grid3x3, Building2, Shapes, Package,
  type LucideIcon,
} from "lucide-react";

/** Curated icon set admins can pick for modules (keeps bundle small vs. importing all icons). */
export const MODULE_ICONS: Record<string, LucideIcon> = {
  LayoutGrid, Layers, SwatchBook, Palette, Sofa, Armchair, Lamp, LampCeiling, Lightbulb, Wrench, Hammer, Plug, Zap, Frame, Gem, Sparkles,
  Home, Building2, DoorOpen, Bath, ChefHat, Brush, Droplets, Leaf, Ruler, Camera, ImageIcon, Megaphone, BookOpen, Blocks, Component, PanelsTopLeft, Fan, Grid3x3, Shapes, Package,
};

export const MODULE_ICON_NAMES = Object.keys(MODULE_ICONS);

export function DynamicIcon({ name, className, strokeWidth = 1.6 }: { name?: string | null; className?: string; strokeWidth?: number }) {
  const Icon = (name && MODULE_ICONS[name]) || LayoutGrid;
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden />;
}
