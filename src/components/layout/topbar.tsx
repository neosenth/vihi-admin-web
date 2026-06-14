import { LogOut, Menu, Search } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { NAV } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import { cleanEnum, initials } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ThemeToggle } from './theme-toggle';

export function Topbar({ onOpenSidebar, onOpenCommand }: { onOpenSidebar: () => void; onOpenCommand: () => void }) {
  const loc = useLocation();
  const { staff, signOut } = useAuth();
  const current = NAV.find((n) => loc.pathname === n.to || loc.pathname.startsWith(`${n.to}/`));
  const title = current?.label ?? 'Console';

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onOpenSidebar} aria-label="Open menu">
        <Menu />
      </Button>
      <h1 className="text-sm font-semibold">{title}</h1>

      <div className="ml-auto flex items-center gap-2">
        <button
          onClick={onOpenCommand}
          className="hidden items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent sm:flex"
        >
          <Search className="size-4" />
          <span>Search</span>
          <kbd className="ml-2 rounded border bg-muted px-1.5 py-px font-mono text-[10px]">⌘K</kbd>
        </button>
        <Button variant="ghost" size="icon" className="sm:hidden" onClick={onOpenCommand} aria-label="Search">
          <Search />
        </Button>
        <ThemeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Avatar className="size-8">
                <AvatarFallback>{initials(staff?.displayName || staff?.email)}</AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="space-y-0.5">
              <div className="text-sm font-medium text-foreground">{staff?.displayName || staff?.email}</div>
              <div className="truncate text-xs text-muted-foreground">{staff?.email}</div>
              <div className="text-xs capitalize text-muted-foreground">{cleanEnum(staff?.role)}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onClick={signOut}>
              <LogOut />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
