'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from '@ui-sdk/react/navigation-menu';
import { signOut } from '@/app/admin/actions';

interface AdminSidebarProps {
  userEmail: string;
}

export default function AdminSidebar({ userEmail }: AdminSidebarProps) {
  const pathname = usePathname() ?? '';

  const isActive = (href: string) => {
    if (href === '/admin') return pathname === href;
    return pathname === href || pathname.startsWith(href + '/');
  };

  return (
    <aside
      style={{
        width: '250px',
        backgroundColor: 'var(--bg-secondary)',
        borderRight: '1px solid var(--border-color)',
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        position: 'sticky',
        top: 0,
      }}
    >
      <div
        style={{
          padding: '1.5rem',
          borderBottom: '1px solid var(--border-color)',
          marginBottom: '1.5rem',
        }}
      >
        <h2
          style={{
            margin: 0,
            fontSize: '1.25rem',
            fontWeight: 700,
            color: 'var(--accent)',
          }}
        >
          Citychurch
        </h2>
        <p
          style={{
            margin: '0.25rem 0 0 0',
            fontSize: '0.875rem',
            color: 'var(--text-secondary)',
          }}
        >
          Admin Panel
        </p>
      </div>

      <NavigationMenu aria-label="Admin" orientation="vertical" className="admin-sidebar-nav" style={{ flex: 1 }}>
        <NavigationMenuList>
          <NavigationMenuItem>
            <NavigationMenuLink current={isActive('/admin')} render={<Link href="/admin" />}>
              Dashboard
            </NavigationMenuLink>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuLink current={isActive('/admin/blog')} render={<Link href="/admin/blog" />}>
              Blog Posts
            </NavigationMenuLink>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuLink current={isActive('/admin/sermons')} render={<Link href="/admin/sermons" />}>
              Sermons
            </NavigationMenuLink>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuLink current={isActive('/admin/ministries')} render={<Link href="/admin/ministries" />}>
              Ministries
            </NavigationMenuLink>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuLink current={isActive('/admin/media')} render={<Link href="/admin/media" />}>
              Media
            </NavigationMenuLink>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuLink current={isActive('/admin/proof-of-life')} render={<Link href="/admin/proof-of-life" />}>
              Proof of Life
            </NavigationMenuLink>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuLink current={isActive('/admin/discipleship')} render={<Link href="/admin/discipleship" />}>
              Discipleship
            </NavigationMenuLink>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuLink current={isActive('/admin/christmas')} render={<Link href="/admin/christmas" />}>
              Christmas Banquets
            </NavigationMenuLink>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>

      <div
        style={{
          padding: '1rem 1.5rem',
          borderTop: '1px solid var(--border-color)',
          marginTop: 'auto',
        }}
      >
        <p
          style={{
            margin: '0 0 0.75rem 0',
            fontSize: '0.75rem',
            color: 'var(--text-muted)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          title={userEmail}
        >
          Signed in as <strong style={{ color: 'var(--text-secondary)' }}>{userEmail}</strong>
        </p>
        <form action={signOut}>
          <button
            type="submit"
            style={{
              width: '100%',
              padding: '0.5rem 0.75rem',
              backgroundColor: 'transparent',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '0.8125rem',
              fontWeight: 500,
              marginBottom: '0.75rem',
              transition: 'all 0.2s ease',
            }}
          >
            Sign out
          </button>
        </form>
        <Link
          href="/"
          style={{
            display: 'block',
            padding: '0.5rem 0.75rem',
            color: 'var(--text-muted)',
            textDecoration: 'none',
            textAlign: 'center',
            fontSize: '0.8125rem',
          }}
        >
          ← Back to site
        </Link>
      </div>
    </aside>
  );
}
