import type { ComponentType } from 'react';
import { BadgeCheck, BarChart3, CreditCard, FileVideo, Gavel, Smartphone, UserCog, Users, Workflow } from 'lucide-react';
import type { Action } from './auth';

export type NavItem = {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  action: Action;
};

export const NAV: NavItem[] = [
  { to: '/overview', label: 'Overview', icon: BarChart3, action: 'metrics.view' },
  { to: '/users', label: 'Users', icon: Users, action: 'users.view' },
  { to: '/content', label: 'Content', icon: FileVideo, action: 'content.view' },
  { to: '/gigs', label: 'Gigs', icon: Workflow, action: 'gigs.view' },
  { to: '/payments', label: 'Payments', icon: CreditCard, action: 'payments.view' },
  { to: '/disputes', label: 'Disputes', icon: Gavel, action: 'payments.view' },
  { to: '/verification', label: 'Verification', icon: BadgeCheck, action: 'verification.view' },
  { to: '/staff', label: 'Staff', icon: UserCog, action: 'staff.manage' },
  { to: '/app-update', label: 'App Update', icon: Smartphone, action: 'appUpdate.manage' },
];
