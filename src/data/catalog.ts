import {
  Box,
  Flame,
  Snowflake,
  Sun,
  ThermometerSnowflake,
  Trees,
  type LucideIcon,
} from 'lucide-react';
import type { StorageType } from '../types';

export const STORAGE_TYPES: Record<
  StorageType,
  { label: string; short: string; temp: string; icon: LucideIcon; tint: string; description: string }
> = {
  dry: {
    label: 'Dry storage',
    short: 'Dry',
    temp: 'Ambient, shaded',
    icon: Box,
    tint: 'from-amber-100 to-orange-50 text-amber-700',
    description: 'General cargo, packaged goods, retail and e-commerce stock.',
  },
  ambient: {
    label: 'Air-conditioned',
    short: 'Ambient',
    temp: '18°C – 25°C',
    icon: Sun,
    tint: 'from-sky-100 to-blue-50 text-sky-700',
    description: 'Cosmetics, electronics, FMCG and temperature-sensitive goods.',
  },
  chilled: {
    label: 'Chilled',
    short: 'Chilled',
    temp: '0°C – 8°C',
    icon: ThermometerSnowflake,
    tint: 'from-cyan-100 to-teal-50 text-cyan-700',
    description: 'Fresh produce, dairy, beverages and pharmaceuticals.',
  },
  frozen: {
    label: 'Frozen',
    short: 'Frozen',
    temp: '−18°C and below',
    icon: Snowflake,
    tint: 'from-indigo-100 to-blue-50 text-indigo-700',
    description: 'Frozen food, meat, seafood and ice cream.',
  },
  hazmat: {
    label: 'Hazardous',
    short: 'Hazmat',
    temp: 'Civil Defence approved',
    icon: Flame,
    tint: 'from-rose-100 to-red-50 text-rose-700',
    description: 'Chemicals, oils, aerosols and classified dangerous goods.',
  },
  'open-yard': {
    label: 'Open yard',
    short: 'Open yard',
    temp: 'Outdoor, fenced',
    icon: Trees,
    tint: 'from-emerald-100 to-green-50 text-emerald-700',
    description: 'Containers, machinery, raw materials and oversized items.',
  },
};

export const CITIES = [
  { name: 'Riyadh', region: 'Central Region', image: 'https://images.unsplash.com/photo-1586724237569-f3d0c1dee8c6?auto=format&fit=crop&w=900&q=70' },
  { name: 'Jeddah', region: 'Western Region', image: 'https://images.unsplash.com/photo-1578895101408-1a36b834405b?auto=format&fit=crop&w=900&q=70' },
  { name: 'Dammam', region: 'Eastern Province', image: 'https://images.unsplash.com/photo-1494412574643-ff11b0a5c1c3?auto=format&fit=crop&w=900&q=70' },
  { name: 'Khobar', region: 'Eastern Province', image: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&w=900&q=70' },
];

export const FACILITIES = [
  'CCTV 24/7',
  'Security guards',
  'Fire suppression',
  'Racking system',
  'Forklifts',
  'Loading docks',
  'WMS access',
  'Temperature monitoring',
  'Truck parking',
  'Office space',
  'Backup generator',
  'Pest control',
];

export const VAT_RATE = 0.15;
