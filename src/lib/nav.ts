import type { ComponentType } from 'react';
import { BadgeCheck, BarChart3, CreditCard, FileVideo, Filter, Gavel, Images, LayoutGrid, MapPin, Smartphone, Sparkles, UserCog, Users } from 'lucide-react';
import type { Action } from './auth';

export type NavItem = {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  action: Action;
};

export const NAV: NavItem[] = [
  { to: '/overview', label: 'Overview', icon: BarChart3, action: 'metrics.view' },
  { to: '/guest-funnel', label: 'Guest funnel', icon: Filter, action: 'metrics.view' },
  { to: '/users', label: 'Users', icon: Users, action: 'users.view' },
  { to: '/content', label: 'Content', icon: FileVideo, action: 'content.view' },
  { to: '/payments', label: 'Payments', icon: CreditCard, action: 'payments.view' },
  { to: '/disputes', label: 'Disputes', icon: Gavel, action: 'payments.view' },
  { to: '/verification', label: 'Verification', icon: BadgeCheck, action: 'verification.view' },
  { to: '/catalog', label: 'Catalog', icon: LayoutGrid, action: 'catalog.view' },
  { to: '/banners', label: 'Banners', icon: Images, action: 'catalog.view' },
  { to: '/cities', label: 'Cities', icon: MapPin, action: 'catalog.view' },
  { to: '/providers', label: 'Providers', icon: Sparkles, action: 'providers.view' },
  { to: '/staff', label: 'Staff', icon: UserCog, action: 'staff.manage' },
  { to: '/app-update', label: 'App Update', icon: Smartphone, action: 'appUpdate.manage' },
];
