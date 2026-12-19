
import React, { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ErrorBoundary } from './components/ErrorBoundary';
import Loader from './components/Loader';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import FashionStore from './components/FashionStore';
import About from './components/About';
import Portfolio from './components/Portfolio';
import Contact from './components/Contact';
import Footer from './components/Footer';
import CustomCursor from './components/CustomCursor';
import ProductPage from './components/ProductPage';
import CartDrawer from './components/CartDrawer';
import WishlistDrawer from './components/WishlistDrawer';
import CheckoutPage from './components/CheckoutPage';
import ConciergeInitiatedPage from './components/ConciergeInitiatedPage';
import MyOrdersPage from './components/MyOrdersPage';
import AuthModal from './components/AuthModal';
import { SecurityNotificationBanner } from './components/SecurityNotificationBanner';
import AdminDashboard from './components/AdminDashboard';
import AdminSetupPage from './components/AdminSetupPage';
import PremiumBackground from './components/PremiumBackground';
import PrivacyPolicyPage from './components/PrivacyPolicyPage';
import TermsPage from './components/TermsPage';
import ShippingPage from './components/ShippingPage';
import ReturnsPage from './components/ReturnsPage';
import ArchivePage from './components/ArchivePage';
import ContactPage from './components/ContactPage';
import { AdminRoute } from './components/AdminRoute'; 
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider, useCart } from './context/CartContext';
import { SettingsProvider } from './context/SettingsContext';
import { WishlistItem } from './types';
import { storage } from './utils/storage';
import { db } from './utils/db';

// ... (Existing WelcomeToast component)
const WelcomeToast = ({ name }: { name: string }) => (
  <motion.div 
    initial={{ opacity: 0, y: -20, x: 20 }} 
    animate={{ opacity: 1, y: 0, x: 0 }} 
    exit={{ opacity: 0, y: -20, x: 20 }}
    transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
    className="fixed top-24 right-8 z-[90] bg-[#0A0A0A]/90 border border-gold-500/20 backdrop-blur-md px-6 py-4 flex items-center gap-4 shadow-[0_10px_40px_rgba(0,0,0,0.5)] rounded-sm pointer-events-none"
  >
     <div className="w-2 h-2 rounded-full bg-gold-500 animate-pulse shadow-[0_0_10px_#D4AF37]" />
     <div>
       <p className="text-white font-serif text-sm tracking-wide">Welcome back, {name}</p>
       <p className="text-gold-500/60 text-[9px] uppercase tracking-widest mt-1">Your concierge remembers your preferences.</p>
     </div>
  </motion.div>
);

function AppContent() {
  const [loading, setLoading] = useState(true);
  const [showProductPage, setShowProductPage] = useState(false);
  const [showArchivePage, setShowArchivePage] = useState(false);
  const [showContactPage, setShowContactPage] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showAdminSetup, setShowAdminSetup] = useState(false);
  const [showMyOrders, setShowMyOrders] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [showShipping, setShowShipping] = useState(false);
  const [showReturns, setShowReturns] = useState(false);
  
  const [activeDossierCode, setActiveDossierCode] = useState<string | null>(null);
  const [directCheckoutItem, setDirectCheckoutItem] = useState<any | null>(null);
  const [showWelcome, setShowWelcome] = useState(false);

  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [activeOrders, setActiveOrders] = useState<any[]>([]);
  
  const { user, openAuthModal } = useAuth();
  const { addToCart, addMultipleToCart, clearCart, isCartOpen } = useCart();

  // Synchronize and load wishlist from Firebase & local storage
  useEffect(() => {
    const loadWishlist = async () => {
      if (user && user.id) {
        try {
          const cloudWishlist = await db.getWishlist(user.id);
          if (cloudWishlist && cloudWishlist.length > 0) {
            setWishlistItems(cloudWishlist);
            storage.setWishlist(cloudWishlist);
            return;
          }
        } catch (e) {
          console.warn("Could not retrieve cloud wishlist:", e);
        }
      }
      const local = storage.getWishlist();
      setWishlistItems(local);
    };
    loadWishlist();
  }, [user]);

  useEffect(() => {
    if (user) {
      db.getMyOrders().then(orders => {
        const active = orders.filter(o => !['DELIVERED', 'EXPERIENCE_UNLOCKED', 'CANCELLED'].includes(o.orderStatus));
        setActiveOrders(active);
      });
    } else {
      setActiveOrders([]);
    }
  }, [user, activeDossierCode]);

  useEffect(() => {
    if (!loading && user) {
       const t1 = setTimeout(() => setShowWelcome(true), 1500);
       const t2 = setTimeout(() => setShowWelcome(false), 6000);
       return () => { clearTimeout(t1); clearTimeout(t2); };
    }
  }, [loading, user]);

  useEffect(() => {
    const syncRouteFromLocation = () => {
      const path = window.location.pathname.toLowerCase();
      if (path === '/admin' || path === '/admin/dashboard') {
        setShowAdmin(true);
      } else if (path === '/admin/login') {
        setShowAdmin(true);
        openAuthModal('login');
      } else if (path === '/admin/setup') {
        setShowAdminSetup(true);
      } else if (path === '/login' || path === '/signin') {
        openAuthModal('login');
      } else if (path === '/register' || path === '/signup') {
        openAuthModal('signup');
      } else if (path === '/store' || path === '/shop' || path === '/collection') {
        setShowProductPage(true);
      } else if (path === '/archive' || path === '/vault') {
        setShowArchivePage(true);
      } else if (path === '/concierge' || path === '/contact') {
        setShowContactPage(true);
      } else if (path === '/orders' || path === '/my-orders' || path === '/track') {
        setShowMyOrders(true);
      } else if (path === '/privacy') {
        setShowPrivacy(true);
      } else if (path === '/terms') {
        setShowTerms(true);
      } else if (path === '/shipping') {
        setShowShipping(true);
      } else if (path === '/returns') {
        setShowReturns(true);
      }
    };

    syncRouteFromLocation();
    window.addEventListener('popstate', syncRouteFromLocation);
    return () => window.removeEventListener('popstate', syncRouteFromLocation);
  }, []);

  const toggleWishlist = (item: WishlistItem) => {
    setWishlistItems(prev => {
      const exists = prev.find(i => i.id === item.id);
      const next = exists ? prev.filter(i => i.id !== item.id) : [...prev, item];
      storage.setWishlist(next);
      if (user && user.id) {
        db.saveWishlist(user.id, next).catch(err => {
          console.error("Failed to sync wishlist with cloud:", err);
        });
      }
      return next;
    });
  };

  const moveWishlistToCart = async (item: WishlistItem) => {
    const added = await addToCart(item);
    if (!added) return;
    setWishlistItems(prev => {
      const next = prev.filter(i => i.id !== item.id);
      storage.setWishlist(next);
      if (user && user.id) {
        db.saveWishlist(user.id, next).catch(() => {});
      }
      return next;
    });
  };

  const moveAllWishlistToCart = async () => {
    if (wishlistItems.length === 0) return;
    const addedCount = await addMultipleToCart(wishlistItems, true);
    if (addedCount > 0) {
      setIsWishlistOpen(false);
      setWishlistItems([]);
      storage.setWishlist([]);
      if (user && user.id) {
        db.saveWishlist(user.id, []).catch(() => {});
      }
    }
  };

  const handleCheckout = () => {
    setDirectCheckoutItem(null);
    setShowCheckout(true);
  };

  const handleRegisterDossier = (details: any) => {
    clearCart();
    setDirectCheckoutItem(null);
    setShowCheckout(false);
    if (details?.orderCode) {
      storage.saveOrderCode(details.orderCode);
      if (details.items && details.items.length > 0) {
        storage.saveConfirmedOrder({
          ...details,
          id: details.orderId || details.orderCode,
          code: details.orderCode,
          conciergeCode: details.orderCode,
          createdAt: details.createdAt || new Date().toISOString()
        });
      }
      setActiveDossierCode(details.orderCode);
    }
  };

  useEffect(() => {
    const hasOverlay = loading || isWishlistOpen || isCartOpen || showProductPage || showCheckout || Boolean(activeDossierCode) || showAdmin || showAdminSetup || showMyOrders || showPrivacy || showTerms || showShipping || showReturns || showArchivePage || showContactPage;
    document.body.style.overflow = hasOverlay ? 'hidden' : 'auto';
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [loading, isWishlistOpen, isCartOpen, showProductPage, showCheckout, activeDossierCode, showAdmin, showAdminSetup, showMyOrders, showPrivacy, showTerms, showShipping, showReturns, showArchivePage, showContactPage]);

  useEffect(() => {
     const handler = (e: KeyboardEvent) => {
         if (e.ctrlKey && e.shiftKey && e.key === 'A') {
             setShowAdmin(prev => !prev);
         }
     };
     window.addEventListener('keydown', handler);
     return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <div className="relative min-h-screen bg-transparent text-white select-none selection:bg-transparent selection:text-white">
      
      {/* Global Cinematic Background */}
      <PremiumBackground />

      {!loading && <CustomCursor />}
      
      <AuthModal />

      <AnimatePresence>
        {showWelcome && user && <WelcomeToast name={user.fullName.split(' ')[0]} />}
      </AnimatePresence>

      <div 
        className="pointer-events-none fixed inset-0 z-[60] opacity-[0.03] mix-blend-overlay"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
        }}
      />

      <CartDrawer 
        onCheckout={handleCheckout}
      />

      <WishlistDrawer
        isOpen={isWishlistOpen}
        onClose={() => setIsWishlistOpen(false)}
        wishlistItems={wishlistItems}
        onRemoveItem={(id) => {
          setWishlistItems(prev => {
            const next = prev.filter(i => i.id !== id);
            storage.setWishlist(next);
            if (user && user.id) {
              db.saveWishlist(user.id, next).catch(() => {});
            }
            return next;
          });
        }}
        onMoveToCart={moveWishlistToCart}
        onMoveAllToCart={moveAllWishlistToCart}
      />

      <AnimatePresence mode="wait">
        {loading ? (
          <Loader key="loader" onLoadingComplete={() => setLoading(false)} />
        ) : (
          <>
             {showAdminSetup ? (
                <AdminSetupPage
                  key="admin-setup"
                  onSuccess={() => {
                    setShowAdminSetup(false);
                    const hasToken = storage.getToken();
                    setShowAdmin(true);
                    if (hasToken) {
                        window.history.pushState({}, '', '/admin/dashboard');
                    } else {
                        openAuthModal();
                        window.history.pushState({}, '', '/admin/login');
                    }
                  }}
                  onCancel={() => {
                    setShowAdminSetup(false);
                    window.history.pushState({}, '', '/');
                  }}
                />
             ) : showAdmin ? (
                <AdminRoute key="admin-dash" onExit={() => setShowAdmin(false)}>
                  <AdminDashboard 
                    onExit={() => setShowAdmin(false)} 
                    onViewArchive={() => {
                      setShowAdmin(false);
                      setShowArchivePage(true);
                    }}
                    onViewConcierge={() => {
                      setShowAdmin(false);
                      setShowContactPage(true);
                    }}
                  />
                </AdminRoute>
             ) : (
                 <>
                 {!(showProductPage || showCheckout || activeDossierCode || showMyOrders || showPrivacy || showTerms || showShipping || showReturns || showArchivePage || showContactPage) && (
                    <motion.main 
                      key="main-content"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0, transition: { duration: 0.8, ease: "easeInOut" } }}
                      className="relative z-10"
                    >
                      <Navbar 
                        onOpenWishlist={() => setIsWishlistOpen(true)}
                        onOpenFashionStore={() => setShowProductPage(true)}
                        onOpenAdmin={() => setShowAdmin(true)}
                        onOpenMyOrders={() => setShowMyOrders(true)}
                        onOpenArchive={() => setShowArchivePage(true)}
                        onOpenContact={() => setShowContactPage(true)}
                      />
                      <Hero />
                      <FashionStore onEnterStore={() => setShowProductPage(true)} />
                      <About />
                      <Portfolio onEnterShop={() => setShowProductPage(true)} />
                      <Contact onOpenConcierge={() => setShowContactPage(true)} />
                      <Footer 
                        onOpenStore={() => setShowProductPage(true)} 
                        onOpenArchive={() => setShowArchivePage(true)}
                        onOpenContact={() => setShowContactPage(true)}
                        onOpenPrivacy={() => setShowPrivacy(true)}
                        onOpenTerms={() => setShowTerms(true)}
                        onOpenShipping={() => setShowShipping(true)}
                        onOpenReturns={() => setShowReturns(true)}
                      />
                    </motion.main>
                 )}

                 <AnimatePresence mode="wait">
                    {showPrivacy && (
                      <PrivacyPolicyPage 
                        key="privacy-page" 
                        onClose={() => setShowPrivacy(false)} 
                      />
                    )}
                    {showTerms && (
                      <TermsPage 
                        key="terms-page" 
                        onClose={() => setShowTerms(false)} 
                      />
                    )}
                    {showShipping && (
                      <ShippingPage 
                        key="shipping-page" 
                        onClose={() => setShowShipping(false)} 
                      />
                    )}
                    {showReturns && (
                      <ReturnsPage 
                        key="returns-page" 
                        onClose={() => setShowReturns(false)} 
                      />
                    )}
                    {showArchivePage && (
                      <ArchivePage 
                        key="archive-page" 
                        onBack={() => setShowArchivePage(false)} 
                      />
                    )}
                    {showContactPage && (
                      <ContactPage 
                        key="contact-page" 
                        onClose={() => setShowContactPage(false)} 
                      />
                    )}
                    {showProductPage && (
                      <ProductPage 
                        key="product-page"
                        onBack={() => setShowProductPage(false)} 
                        onBuyNow={(item) => {
                            if (item) {
                              setDirectCheckoutItem(item);
                            }
                            setShowProductPage(false);
                            setShowCheckout(true);
                        }}
                        onToggleWishlist={toggleWishlist}
                        wishlistItems={wishlistItems}
                      />
                    )}
                    {showCheckout && (
                      <CheckoutPage
                        key="checkout-page"
                        directItem={directCheckoutItem}
                        onBack={() => {
                          setDirectCheckoutItem(null);
                          setShowCheckout(false);
                        }}
                        onRegisterConciergeOrder={handleRegisterDossier}
                      />
                    )}
                    {activeDossierCode && (
                      <ConciergeInitiatedPage
                        key="confirmation-page"
                        orderCode={activeDossierCode}
                        onBackToGallery={() => setActiveDossierCode(null)}
                      />
                    )}
                    {showMyOrders && (
                      <MyOrdersPage 
                        key="my-orders"
                        onBack={() => setShowMyOrders(false)}
                      />
                    )}
                 </AnimatePresence>
                 </>
             )}
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CartProvider>
          <SettingsProvider>
            <AppContent />
          </SettingsProvider>
        </CartProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
