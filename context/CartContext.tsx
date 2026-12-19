import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { CartItem } from '../types';
import { db } from '../utils/db';
import { useAuth } from './AuthContext';
import { storage } from '../utils/storage';

interface CartContextType {
  cartItems: CartItem[];
  isCartOpen: boolean;
  cartLoading: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (item: Omit<CartItem, 'quantity'>, openDrawer?: boolean) => Promise<boolean>;
  addMultipleToCart: (items: Omit<CartItem, 'quantity'>[], openDrawer?: boolean) => Promise<number>;
  removeFromCart: (cartItemId: string | undefined) => Promise<void>;
  updateQuantity: (cartItemId: string | undefined, delta: number) => Promise<void>;
  clearCart: () => void;
  refreshCart: () => Promise<void>;
  cartCount: number;
  total: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartLoading, setCartLoading] = useState(false);
  const { user } = useAuth();

  const notifyCart = (message: string) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('deuz_cart_notice', { detail: { message } }));
    }
  };

  // Helper to normalize backend response
  const mapBackendCartToFrontend = (backendCart: any): CartItem[] => {
    if (!backendCart || !Array.isArray(backendCart.items)) return [];
    
    return backendCart.items.map((item: any) => {
        // If product is populated
        if (item.product && typeof item.product === 'object') {
            const maxStock = item.product.countInStock ?? 99;

            return {
                cartItemId: item._id || item.cartItemId || `${item.product._id || item.product.id}_${item.selectedSize}`, // The ID of the line item in cart
                id: item.product._id || item.product.id, // The Product ID
                title: item.product.title,
                price: item.product.price,
                image: item.product.image,
                quantity: item.quantity,
                selectedSize: item.selectedSize,
                category: item.product.category,
                maxStock: maxStock
            };
        }
        return null;
    }).filter(Boolean) as CartItem[];
  };

  const refreshCart = async () => {
    setCartLoading(true);
    try {
      if (user) {
        const serverCart = await db.getCart();
        setCartItems(mapBackendCartToFrontend(serverCart));
      } else {
        const stored = storage.getCart();
        if (stored && stored.length > 0) {
            const results = await Promise.all(
              stored.map(async (item: CartItem) => {
                try {
                  const pDoc = await db.getProductById(String(item.id));
                  if (!pDoc) return { item: null, modified: true };
                  const maxStock = pDoc.countInStock ?? 99;
                  if (maxStock <= 0) return { item: null, modified: true };
                  return { item: { ...item, maxStock }, modified: false };
                } catch {
                  return { item, modified: false };
                }
              })
            );
            const cartModified = results.some(r => r.modified);
            const validStored = results.map(r => r.item).filter(Boolean) as CartItem[];
            if (cartModified) {
                storage.setCart(validStored);
            }
            setCartItems(validStored);
        } else {
            setCartItems([]);
        }
      }
    } catch (error) {
      console.warn("Cart refresh notice", error);
    } finally {
      setCartLoading(false);
    }
  };

  // Initialize and Sync Cart
  useEffect(() => {
    let mounted = true;

    const initializeCart = async () => {
      if (!mounted) return;
      setCartLoading(true);
      try {
        if (user) {
          // 1. User Logged In
          const localCart = storage.getCart();
          
          if (Array.isArray(localCart) && localCart.length > 0) {
            try {
              // Attempt Merge
              const finalCart = await db.mergeCart(localCart);
              if (mounted) {
                setCartItems(mapBackendCartToFrontend(finalCart));
                storage.removeCart(); // Only clear if merge succeeds
              }
            } catch (err) {
              console.warn("Merge failed, fetching server cart instead");
              // Fallback: Just get server cart
              const serverCart = await db.getCart();
              if (mounted) setCartItems(mapBackendCartToFrontend(serverCart));
            }
          } else {
            // Local empty, fetch server
            const serverCart = await db.getCart();
            if (mounted) setCartItems(mapBackendCartToFrontend(serverCart));
          }
        } else {
          // 2. Guest User - Load from Storage
          const stored = storage.getCart();
          if (stored && stored.length > 0) {
              try {
                  const results = await Promise.all(
                    stored.map(async (item: CartItem) => {
                      try {
                        const pDoc = await db.getProductById(String(item.id));
                        if (!pDoc) return { item: null, modified: true };
                        const maxStock = pDoc.countInStock ?? 99;
                        if (maxStock <= 0) return { item: null, modified: true };
                        return { item: { ...item, maxStock }, modified: false };
                      } catch {
                        return { item, modified: false };
                      }
                    })
                  );
                  const cartModified = results.some(r => r.modified);
                  const validStored = results.map(r => r.item).filter(Boolean) as CartItem[];
                  if (cartModified) {
                      storage.setCart(validStored);
                  }
                  if (mounted) setCartItems(validStored);
              } catch {
                  if (mounted) setCartItems(stored);
              }
          } else {
              if (mounted) setCartItems(stored || []);
          }
        }
      } catch (error) {
        console.warn("Cart initialization notice", error);
      } finally {
        if (mounted) setCartLoading(false);
      }
    };

    initializeCart();
    
    return () => { mounted = false; };
  }, [user]);

  // Persist Guest Cart
  useEffect(() => {
    if (!user) {
      storage.setCart(cartItems);
    }
  }, [cartItems, user]);

  const addToCart = async (newItem: Omit<CartItem, 'quantity'>, openDrawer: boolean = true) => {
    setCartLoading(true);
    
    // Sanitize item to prevent circular references (e.g. if event object passed)
    const sanitizedItem: Omit<CartItem, 'quantity'> = {
        id: newItem.id,
        title: newItem.title,
        price: newItem.price,
        image: newItem.image,
        category: newItem.category,
        selectedSize: newItem.selectedSize,
        maxStock: newItem.maxStock,
        productType: newItem.productType,
        description: newItem.description,
        details: newItem.details,
        cartItemId: newItem.cartItemId || Math.random().toString(36).substring(2, 15)
    };

    if (user) {
      try {
        const updatedCart = await db.addToCart(sanitizedItem);
        setCartItems(mapBackendCartToFrontend(updatedCart));
        if (openDrawer) setIsCartOpen(true);
        setCartLoading(false);
        return true;
      } catch (e: any) {
        let errorMsg = e.message || "Unable to secure item. Please check availability.";
        try {
            const parsed = JSON.parse(e.message);
            if (parsed.error) {
                errorMsg = parsed.error;
            }
        } catch(err) {}
        
        if (!errorMsg.includes('stock') && !errorMsg.includes('allocation')) {
            errorMsg = "Unable to secure item. Please check availability.";
        }
        notifyCart(errorMsg);
        setCartLoading(false);
        return false;
      }
    } else {
      const existingIndex = cartItems.findIndex(item =>
        item.id === sanitizedItem.id && item.selectedSize === sanitizedItem.selectedSize
      );
      const max = sanitizedItem.maxStock ?? 99;

      if (max <= 0) {
        notifyCart('This artifact is currently out of stock.');
        setCartLoading(false);
        return false;
      }

      if (existingIndex > -1 && cartItems[existingIndex].quantity >= max) {
        notifyCart('Maximum allocation reached for this artifact.');
        setCartLoading(false);
        return false;
      }

      setCartItems(prev => {
        const idx = prev.findIndex(item =>
          item.id === sanitizedItem.id && item.selectedSize === sanitizedItem.selectedSize
        );
        if (idx > -1) {
          const updated = [...prev];
          const currentQty = updated[idx].quantity;
          if (currentQty < max) {
            updated[idx] = { ...updated[idx], quantity: currentQty + 1 };
          }
          return updated;
        }
        const guestCartItemId = `guest_${sanitizedItem.id}_${sanitizedItem.selectedSize || 'std'}_${Date.now()}`;
        return [...prev, { ...sanitizedItem, quantity: 1, cartItemId: guestCartItemId }];
      });
      if (openDrawer) setIsCartOpen(true);
      setCartLoading(false);
      return true;
    }
  };

  const addMultipleToCart = async (items: Omit<CartItem, 'quantity'>[], openDrawer: boolean = true) => {
    if (!items || items.length === 0) return 0;
    let addedCount = 0;
    for (const item of items) {
      const ok = await addToCart(item, false);
      if (ok) addedCount += 1;
    }
    if (addedCount > 0 && openDrawer) {
      setIsCartOpen(true);
    }
    return addedCount;
  };

  const updateQuantity = async (cartItemId: string | undefined, delta: number) => {
    if (!cartItemId) return;
    setCartLoading(true);

    if (user) {
        try {
           const currentItem = cartItems.find(i => i.cartItemId === cartItemId);
           if (!currentItem) {
             setCartLoading(false);
             return;
           }
           
           const newQty = currentItem.quantity + delta;
           if (newQty <= 0) {
             setCartLoading(false);
             return;
           }

           const updated = await db.updateCartQty(cartItemId, newQty);
           setCartItems(mapBackendCartToFrontend(updated));
        } catch(e: any) {
           let errorMsg = e.message;
           try {
               const parsed = JSON.parse(e.message);
               if (parsed.error) errorMsg = parsed.error;
           } catch(err) {}
           
           if(errorMsg && (errorMsg.includes('stock') || errorMsg.includes('allocation'))) {
             notifyCart(errorMsg);
           }
        }
    } else {
        setCartItems(prev => prev.map(item => {
          if (item.cartItemId === cartItemId) {
            const newQty = item.quantity + delta;
            if (newQty <= 0) return item;
            
            const max = item.maxStock ?? 99;
            if (newQty > max) {
                notifyCart('Maximum allocation reached for this artifact.');
                return item;
            }
            return { ...item, quantity: newQty };
          }
          return item;
        }));
    }
    setCartLoading(false);
  };

  const removeFromCart = async (cartItemId: string | undefined) => {
    if (!cartItemId) return;
    setCartLoading(true);
    
    if (user) {
        try {
          const updated = await db.removeCartItem(cartItemId);
          setCartItems(mapBackendCartToFrontend(updated));
        } catch(e) { console.warn(e); }
    } else {
        setCartItems(prev => prev.filter(item => item.cartItemId !== cartItemId));
    }
    setCartLoading(false);
  };

  const clearCart = () => {
    setCartItems([]);
    if (!user) storage.removeCart();
  };

  const cartCount = cartItems.reduce((acc, i) => acc + i.quantity, 0);
  // Ensure precise floating point calc
  const total = Math.round(cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100;

  return (
    <CartContext.Provider value={{
      cartItems,
      isCartOpen,
      cartLoading,
      setIsCartOpen,
      addToCart,
      addMultipleToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      refreshCart,
      cartCount,
      total
    }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (context === undefined) {
    return {
      cartItems: [],
      isCartOpen: false,
      cartLoading: false,
      setIsCartOpen: () => {},
      addToCart: async () => false,
      addMultipleToCart: async () => 0,
      removeFromCart: async () => {},
      updateQuantity: async () => {},
      clearCart: () => {},
      refreshCart: async () => {},
      cartCount: 0,
      total: 0
    };
  }
  return context;
};