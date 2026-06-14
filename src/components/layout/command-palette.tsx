import { useNavigate } from 'react-router-dom';
import { LogOut, MoonStar } from 'lucide-react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { NAV } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const navigate = useNavigate();
  const { can, signOut } = useAuth();
  const { toggle } = useTheme();
  const items = NAV.filter((i) => can(i.action));

  const go = (to: string) => {
    onOpenChange(false);
    navigate(to);
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Type a command or search…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup heading="Navigate">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <CommandItem key={item.to} value={item.label} onSelect={() => go(item.to)}>
                <Icon />
                {item.label}
              </CommandItem>
            );
          })}
        </CommandGroup>
        <CommandGroup heading="Actions">
          <CommandItem
            value="toggle theme"
            onSelect={() => {
              onOpenChange(false);
              toggle();
            }}
          >
            <MoonStar />
            Toggle theme
          </CommandItem>
          <CommandItem
            value="sign out"
            onSelect={() => {
              onOpenChange(false);
              signOut();
            }}
          >
            <LogOut />
            Sign out
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
