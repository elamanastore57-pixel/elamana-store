import { useState } from 'react';
import { Menu, Moon, ShoppingBag, Sun, X } from 'lucide-react';
import type { CategoryItem, ProductCategory } from '../types';

export type ActiveView = 'store' | 'admin';
export type ThemeMode = 'light' | 'dark';

interface HeaderProps {
  activeView: ActiveView;
  activeCategory: ProductCategory | 'all';
  categories: CategoryItem[];
  cartCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSelectStore: (category?: ProductCategory | 'all') => void;
  onOpenCart: () => void;
}

export function Header({
  activeView,
  activeCategory,
  categories,
  cartCount,
  theme,
  onToggleTheme,
  onSelectStore,
  onOpenCart,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinkClass = (isActive: boolean) =>
    `text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 py-1 border-b-2 ${
      isActive
        ? 'text-[#1E3A8A] dark:text-white border-[#DC2626]'
        : 'text-[#475569] dark:text-[#CBD5E1] border-transparent hover:text-[#1E3A8A] dark:hover:text-white hover:border-[#CBD5E1] dark:hover:border-[#3B82F6]/50'
    }`;

  // Keep top bar uncluttered (1 store link + up to 3 primary categories = 4 links)
  const topNavCategories = categories.slice(0, 3);
  const isDark = theme === 'dark';

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0B1E3D]/95 backdrop-blur-sm border-b border-[#CBD5E1] dark:border-[#1E3A8A]">
      <div className="max-w-[1280px] mx-auto px-3 sm:px-8 h-16 flex items-center justify-between gap-2 sm:gap-6 md:gap-8">
        {/* Zone 1: Brand Title */}
        <button
          type="button"
          onClick={() => {
            onSelectStore('all');
            setMobileMenuOpen(false);
          }}
          className="text-[13px] sm:text-base lg:text-lg font-bold tracking-tight text-[#1E3A8A] dark:text-white whitespace-nowrap truncate max-w-[155px] sm:max-w-none shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#DC2626] cursor-pointer"
        >
          الأمانة للأدوات الكهربائية والإضاءة الحديثة
        </button>

        {/* Zone 2: Single-line dynamic customer nav links */}
        <nav className="hidden md:flex items-center gap-6" aria-label="التنقل الرئيسي">
          <button
            type="button"
            onClick={() => onSelectStore('all')}
            className={`${navLinkClass(activeView === 'store' && activeCategory === 'all')} cursor-pointer`}
          >
            المتجر
          </button>
          {topNavCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectStore(cat.id)}
              className={`${navLinkClass(
                activeView === 'store' && activeCategory === cat.id
              )} cursor-pointer`}
            >
              {cat.name}
            </button>
          ))}
        </nav>

        {/* Zone 3: Theme Toggle + Primary Cart Action + Mobile Menu */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            title={isDark ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
            aria-label={isDark ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-[#CBD5E1] dark:border-[#2B4C8C] bg-[#F8FAFC] dark:bg-[#132B52] text-[#1E3A8A] dark:text-[#FDE047] hover:bg-[#E2E8F0] dark:hover:bg-[#1E3A8A] transition-colors shrink-0 cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3 sm:px-4 text-xs sm:text-sm font-semibold bg-[#1E3A8A] dark:bg-[#DC2626] text-white rounded-lg hover:bg-[#1D4ED8] dark:hover:bg-[#B91C1C] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626]"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>السلة</span>
            <span className="hidden sm:inline">التسوق</span>
            {cartCount > 0 && (
              <span className="font-mono tabular-nums text-xs text-[#FCA5A5] dark:text-white">
                ({cartCount})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden w-10 h-10 flex items-center justify-center text-[#1E3A8A] dark:text-white rounded-lg border border-[#CBD5E1] dark:border-[#2B4C8C] bg-[#F8FAFC] dark:bg-[#132B52] hover:bg-[#E2E8F0] dark:hover:bg-[#1E3A8A] shrink-0 cursor-pointer"
            aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#CBD5E1] dark:border-[#1E3A8A] bg-white dark:bg-[#0B1E3D] px-3 py-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              onSelectStore('all');
              setMobileMenuOpen(false);
            }}
            className={`h-11 px-3 rounded-lg text-xs sm:text-sm font-semibold text-center border ${
              activeView === 'store' && activeCategory === 'all'
                ? 'bg-[#1E3A8A] dark:bg-[#DC2626] text-white border-[#1E3A8A] dark:border-[#DC2626]'
                : 'bg-[#F8FAFC] dark:bg-[#132B52] text-[#0F172A] dark:text-white border-[#CBD5E1] dark:border-[#2B4C8C]'
            }`}
          >
            المتجر
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                onSelectStore(cat.id);
                setMobileMenuOpen(false);
              }}
              className={`h-11 px-3 rounded-lg text-xs sm:text-sm font-semibold text-center truncate border ${
                activeView === 'store' && activeCategory === cat.id
                  ? 'bg-[#1E3A8A] dark:bg-[#DC2626] text-white border-[#1E3A8A] dark:border-[#DC2626]'
                  : 'bg-[#F8FAFC] dark:bg-[#132B52] text-[#0F172A] dark:text-white border-[#CBD5E1] dark:border-[#2B4C8C]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
