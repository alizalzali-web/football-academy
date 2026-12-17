import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Goal,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Empty, Loading, SearchField } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { formatDay } from '@/data/selectors';
import { demoMode } from '@/data/source';
import { roleLabels, type Role } from '@/data/types';
import { navItems, navigation, visibleItem } from './navigation';
import { useWorkspace } from './workspace';

export function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark">
        <Goal size={24} strokeWidth={1.9} aria-hidden="true" />
      </span>
      <span className="brand-name">
        Pitch<span>Pro</span>
        <small>Academy management</small>
      </span>
    </span>
  );
}

export function AppLayout({ onRole, onLogout }: { onRole: (role: Role) => void; onLogout: () => void }) {
  const { user, work, notices, run } = useWorkspace();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [popover, setPopover] = useState<'profile' | 'notices' | null>(null);
  const [search, setSearch] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [help, setHelp] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem('pitchpro.theme') === 'dark');
  const searchTrigger = useRef<HTMLButtonElement>(null);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const drawerClose = useRef<HTMLButtonElement>(null);
  const unread = notices.filter((notice) => !notice.read).length;
  const current = navItems.find(
    ({ path }) => path === location.pathname || (path !== '/' && location.pathname.startsWith(`${path}/`)),
  );

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('pitchpro.theme', dark ? 'dark' : 'light');
  }, [dark]);

  const closeMobile = useCallback(() => {
    setMobile(false);
    window.requestAnimationFrame(() => menuTrigger.current?.focus());
  }, []);

  useEffect(() => {
    if (mobile) drawerClose.current?.focus();
  }, [mobile]);

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setKeyword('');
        setSearch(true);
      }
      if (event.key === 'Escape') {
        setPopover(null);
        if (mobile) closeMobile();
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [closeMobile, mobile]);

  const closeSearch = () => {
    setSearch(false);
    window.requestAnimationFrame(() => searchTrigger.current?.focus());
  };
  const needle = keyword.trim().toLowerCase();
  const matches = [
    ...navItems
      .filter((item) => visibleItem(item, user.role))
      .map((item) => ({ title: item.label, to: item.path, type: 'Page' })),
    ...(['administrator', 'coach'].includes(user.role)
      ? work.players
          .filter((player) => player.active)
          .map((player) => ({ title: player.name, type: 'Player', to: `/players/${player.id}` }))
      : []),
    ...(['administrator', 'coach'].includes(user.role)
      ? work.teams.map((team) => ({ title: team.name, type: 'Team', to: `/teams/${team.id}` }))
      : []),
  ]
    .filter((item) => item.title.toLowerCase().includes(needle))
    .slice(0, 8);

  const toggle = (item: 'profile' | 'notices') => setPopover((active) => (active === item ? null : item));
  return (
    <div className={`app-shell ${collapsed ? 'shell-collapsed' : ''}`}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      {mobile && (
        <button
          className="mobile-backdrop"
          aria-label="Dismiss navigation menu"
          onClick={closeMobile}
          tabIndex={-1}
        />
      )}
      <aside id="workspace-sidebar" className={`sidebar ${mobile ? 'sidebar-open' : ''}`}>
        <Link to="/" className="brand-link" aria-label="PitchPro home" onClick={() => setMobile(false)}>
          <Brand />
        </Link>
        {mobile && (
          <Button
            ref={drawerClose}
            variant="ghost"
            size="icon"
            className="drawer-close"
            onClick={closeMobile}
            aria-label="Close navigation"
          >
            <X size={20} aria-hidden="true" />
          </Button>
        )}
        <nav className="nav-scroll" aria-label="Main navigation">
          {navigation.map(({ group, items }) => {
            const visible = items.filter((item) => visibleItem(item, user.role));
            return (
              visible.length > 0 && (
                <div className="nav-group" key={group}>
                  <p>{group}</p>
                  {visible.map(({ label, path, icon: Icon }) => (
                    <NavLink
                      to={path}
                      end={path === '/'}
                      key={path}
                      title={label}
                      onClick={() => {
                        setMobile(false);
                        setPopover(null);
                      }}
                    >
                      <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                      <span>{label}</span>
                    </NavLink>
                  ))}
                </div>
              )
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <button onClick={() => setHelp(true)} type="button" title="Help">
            <CircleHelp size={18} aria-hidden="true" />
            <span>Help & shortcuts</span>
          </button>
          {demoMode && (
            <div className="workspace-mode">
              <span className="mode-dot" />
              <span>Demo workspace</span>
            </div>
          )}
        </div>
      </aside>
      <div className="app-body">
        <header className="topbar">
          <div className="topbar-start">
            <Button
              ref={menuTrigger}
              variant="ghost"
              size="icon"
              className="mobile-menu"
              onClick={() => (mobile ? closeMobile() : setMobile(true))}
              aria-label="Toggle navigation"
              aria-controls="workspace-sidebar"
              aria-expanded={mobile}
            >
              <Menu size={20} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="collapse-button"
              onClick={() => setCollapsed(!collapsed)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </Button>
            <div className="breadcrumb" aria-label="Breadcrumb">
              <Link to="/">Workspace</Link>
              <ChevronRight size={14} aria-hidden="true" />
              <span>{current?.label ?? 'Workspace'}</span>
            </div>
          </div>
          <div className="topbar-actions">
            <button
              ref={searchTrigger}
              className="global-search"
              type="button"
              aria-label="Search workspace"
              onClick={() => {
                setKeyword('');
                setSearch(true);
                setPopover(null);
              }}
            >
              <Search size={17} aria-hidden="true" />
              <span>Search workspace…</span>
              <kbd>Ctrl K</kbd>
            </button>
            <Button
              variant="ghost"
              size="icon"
              className="theme-button"
              onClick={() => setDark(!dark)}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </Button>
            <div className="popover-anchor">
              <Button
                variant="ghost"
                size="icon"
                className="notification-trigger"
                onClick={() => toggle('notices')}
                aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
                aria-expanded={popover === 'notices'}
              >
                <Bell size={19} />
                {unread > 0 && <span />}
              </Button>
              {popover === 'notices' && (
                <section className="header-popover notification-panel" aria-label="Notifications">
                  <div className="popover-title">
                    <h2>Notifications</h2>
                    {unread > 0 && <span className="badge tone-mint">{unread} unread</span>}
                  </div>
                  {notices.length ? (
                    notices.map((notice) => (
                      <button
                        type="button"
                        className="notice-row"
                        key={notice.id}
                        onClick={async () => {
                          await run({ type: 'notice.read', id: notice.id });
                          setPopover(null);
                          navigate(
                            notice.href.startsWith('/') && !notice.href.startsWith('//') ? notice.href : '/',
                          );
                        }}
                      >
                        <span className={`notice-indicator ${notice.read ? 'notice-read' : ''}`} />
                        <span>
                          <strong>{notice.title}</strong>
                          <small>{notice.description}</small>
                          <small>{formatDay(notice.date)}</small>
                        </span>
                        <ChevronRight size={15} />
                      </button>
                    ))
                  ) : (
                    <Empty title="You're all caught up" />
                  )}
                </section>
              )}
            </div>
            <span className="header-separator" />
            <div className="popover-anchor">
              <button
                type="button"
                className="profile-trigger"
                onClick={() => toggle('profile')}
                aria-label="Account menu"
                aria-expanded={popover === 'profile'}
              >
                <Avatar name={user.name} />
                <span className="profile-text">
                  <strong>{user.name}</strong>
                  <small>{roleLabels[user.role]}</small>
                </span>
                <ChevronDown size={15} />
              </button>
              {popover === 'profile' && (
                <section className="header-popover profile-panel" aria-label="Account menu">
                  <div className="popover-title profile-menu-title">
                    <strong>{user.name}</strong>
                    <small>{user.email}</small>
                  </div>
                  {demoMode && (
                    <div className="role-switch">
                      <label htmlFor="demo-role">Demo role</label>
                      <select
                        id="demo-role"
                        value={user.role}
                        onChange={(event) => {
                          setPopover(null);
                          onRole(event.target.value as Role);
                          navigate('/');
                        }}
                      >
                        {Object.entries(roleLabels).map(([role, label]) => (
                          <option value={role} key={role}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <button
                    type="button"
                    className="menu-signout"
                    onClick={() => {
                      setPopover(null);
                      onLogout();
                    }}
                  >
                    <LogOut size={17} />
                    Sign out
                  </button>
                </section>
              )}
            </div>
          </div>
        </header>
        {popover && (
          <button
            type="button"
            className="popover-backdrop"
            tabIndex={-1}
            aria-label="Close menu"
            onClick={() => setPopover(null)}
          />
        )}
        <main id="main" className="content" tabIndex={-1}>
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      {search && (
        <Modal title="Search workspace" onClose={closeSearch}>
          <SearchField
            autoFocus
            value={keyword}
            placeholder="Search players, teams, and pages"
            onChange={setKeyword}
          />
          <div className="search-results">
            {matches.map((item) => (
              <button
                type="button"
                key={item.to}
                onClick={() => {
                  closeSearch();
                  navigate(item.to);
                }}
              >
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.type}</small>
                </span>
                <ArrowRight size={16} />
              </button>
            ))}
            {!matches.length && <Empty title="No search results" />}
          </div>
        </Modal>
      )}
      {help && (
        <Modal title="Help & shortcuts" onClose={() => setHelp(false)}>
          <div className="help-lines">
            <p>
              <strong>Search</strong>
              <kbd>Ctrl / ⌘ + K</kbd>
            </p>
            <p>
              <strong>Close a menu or dialog</strong>
              <kbd>Esc</kbd>
            </p>
            {demoMode && (
              <p className="muted">This demo uses fictional records. Changes are saved in this browser.</p>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
