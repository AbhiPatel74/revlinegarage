/**
 * REVLINE VEHICLE — Main Application Controller
 * Handles Garage Booking Workflow, Automatic Repeat-Visit Pricing, Slot Selection,
 * Waiting Lounge Mini-Cafe, Separate QR/Cash Bills & PDF Export, Customer OTP / Owner Auth,
 * and the Full-Width Owner Dashboard.
 */
(function () {
  'use strict';

  const DataLayer = window.RevlineDataLayer;
  const PDFGen = window.RevlinePDF;

  const TIME_SLOTS = [
    '9:00 AM - 11:00 AM',
    '11:00 AM - 1:00 PM',
    '1:00 PM - 3:00 PM',
    '3:00 PM - 5:00 PM',
    '5:00 PM - 7:00 PM'
  ];

  const SERVICE_CATALOG = {
    Bike: [
      {
        name: 'Premium Foam Wash & Chain Lube',
        price: 499,
        desc: 'High-pressure snow foam wash, chain degreasing & lube, and microfiber dry.'
      },
      {
        name: 'General Servicing (Labour + Inspection)',
        price: 999,
        desc: 'Multi-point mechanical inspection & general servicing labour (excl. spare parts).'
      },
      {
        name: 'Full Detailing & Ceramic Polish',
        price: 1799,
        desc: 'Deep decontamination, gloss restoration & protective ceramic polish.'
      }
    ],
    Car: [
      {
        name: 'Exterior Foam Wash + Interior Vacuum',
        price: 799,
        desc: 'High-pressure foam wash, wheel cleaning & full interior cabin vacuum.'
      },
      {
        name: 'Periodic Service (Labour + 20-Point Check)',
        price: 2499,
        desc: 'Comprehensive 20-point inspection & periodic servicing labour (excl. spare parts).'
      },
      {
        name: 'Interior Deep Cleaning + Exterior Wax',
        price: 3499,
        desc: 'Deep interior upholstery/trim sanitization paired with protective exterior wax.'
      },
      {
        name: 'AC Service & Gas Top-Up',
        price: 2999,
        desc: 'AC vent cleaning, compressor & cooling check, and refrigerant gas top-up.'
      }
    ]
  };

  const CAFE_MENU = [
    {
      id: 'masala_chai',
      name: 'Masala Chai',
      price: 40,
      tag: 'Hot Brew',
      image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=600&q=75',
      desc: 'Slow-simmered cardamom, fresh ginger, clove & crushed whole spices.'
    },
    {
      id: 'filter_coffee',
      name: 'Filter Coffee',
      price: 60,
      tag: 'Classic Brew',
      image: 'https://images.unsplash.com/photo-1563311977-d285756282dc?auto=format&fit=crop&w=600&q=75',
      desc: 'Traditional South Indian decoction blended with hot frothed milk.'
    },
    {
      id: 'cold_coffee',
      name: 'Cold Coffee',
      price: 110,
      tag: 'Chilled',
      image: 'https://images.unsplash.com/photo-1769398449496-2414ea88b441?auto=format&fit=crop&w=600&q=75',
      desc: 'Creamy shaken espresso over ice with rich velvety chocolate notes.'
    },
    {
      id: 'iced_latte',
      name: 'Iced Latte',
      price: 140,
      tag: 'Chilled Roast',
      image: 'https://images.unsplash.com/photo-1534778101976-62847782c213?auto=format&fit=crop&w=600&q=75',
      desc: 'Double-shot artisan espresso poured over chilled milk and crystal ice.'
    },
    {
      id: 'garlic_bread',
      name: 'Garlic Bread',
      price: 90,
      tag: 'Freshly Baked',
      image: 'https://images.unsplash.com/photo-1556008531-57e6eefc7be4?auto=format&fit=crop&w=600&q=75',
      desc: 'Crispy toasted baguette slices brushed with herb garlic butter.'
    },
    {
      id: 'grilled_sandwich',
      name: 'Grilled Sandwich',
      price: 130,
      tag: 'Cafe Bite',
      image: 'https://images.unsplash.com/photo-1773925328249-8707fcc41c7b?auto=format&fit=crop&w=600&q=75',
      desc: 'Golden-pressed toasted sandwich layered with spiced veggies and melted cheese.'
    },
    {
      id: 'combo_coffee_sandwich',
      name: 'Combo (Coffee + Sandwich)',
      price: 179,
      tag: 'Value Combo',
      image: 'https://images.unsplash.com/photo-1641848421637-713a3eb9c6cc?auto=format&fit=crop&w=600&q=75',
      desc: 'Freshly brewed Filter/Cold Coffee paired with our hot Grilled Sandwich.'
    }
  ];

  const DEMO_OTP = '1234';
  const OWNER_CREDENTIALS = {
    username: 'owner',
    password: 'admin123'
  };
  const CAFE_CREDENTIALS = {
    username: 'cafe',
    password: 'cafe123'
  };

  // Application State (zero static pre-filled vehicle/slot/cafe values)
  const state = {
    vehicleType: null,
    serviceType: null,
    vehicleModel: '',
    vehicleReg: '',
    visitInfo: DataLayer.computeVisitPricing(0, 0),
    selectedSlot: null,

    cafeQuantities: {
      masala_chai: 0,
      filter_coffee: 0,
      cold_coffee: 0,
      iced_latte: 0,
      garlic_bread: 0,
      grilled_sandwich: 0,
      combo_coffee_sandwich: 0
    },

    servicePaymentMode: 'QR',
    cafePaymentMode: 'QR',

    serviceInvoiceId: generateInvoiceId('SVC'),
    serviceDateTime: formatDisplayDateTime(new Date()),
    serviceConfirmed: false,
    confirmedServiceSnapshot: null,

    cafeInvoiceId: generateInvoiceId('CAFE'),
    cafeDateTime: formatDisplayDateTime(new Date()),
    cafeConfirmed: false,
    confirmedCafeSnapshot: null,

    customerSession: DataLayer.getSavedCustomerSession(),
    ownerLoggedIn: false,
    cafeStaffLoggedIn: false,
    pendingAction: null, // 'service' | 'cafe' | null
    customerAuthMode: 'signup', // 'signup' | 'login'
    matchedRegisteredCustomer: null,
    otpSent: false,

    ownerRecords: [],
    ownerDataSource: 'localStorage',

    cafeOrders: [],
    cafeDashDataSource: 'localStorage',
    cafeDashStatusFilter: 'ALL',

    sessionCafeOrderIds: [],
    activeReadyOrderId: null,
    announcedReadyToastIds: new Set(),

    lastServiceQrPayload: '',
    lastCafeQrPayload: '',

    activeMobileTab: 'home',
    activeMobileBillSheetKind: 'cafe',

    feedbackRating: 5,
    customerFeedbacks: []
  };

  let visitCheckSeq = 0;
  let mobileLookupSeq = 0;
  let revealObserver = null;
  const revealedDynamicSections = new Set();

  function initScrollReveal() {
    const reducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const revealEls = document.querySelectorAll('.reveal');

    if (reducedMotion || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-visible'));
      ['services', 'slots', 'cafe'].forEach((k) => revealedDynamicSections.add(k));
      return;
    }

    revealObserver = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            const groupKey = entry.target.getAttribute('data-reveal-group');
            if (groupKey) {
              revealedDynamicSections.add(groupKey);
            }
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: '0px 0px -16px 0px' }
    );

    revealEls.forEach((el) => revealObserver.observe(el));
  }

  function observeDynamicReveals(container, groupKey) {
    if (!container) return;
    const items = container.querySelectorAll('[data-reveal-group]');
    if (!items.length) return;

    if (revealedDynamicSections.has(groupKey) || !revealObserver || isMobileAppViewport()) {
      items.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    items.forEach((el) => revealObserver.observe(el));
  }

  // =========================================================================
  // UTILITIES
  // =========================================================================
  function generateInvoiceId(prefix) {
    const now = new Date();
    const y = String(now.getFullYear()).slice(-2);
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `RV-${prefix}-${y}${m}${d}-${rand}`;
  }

  function formatDisplayDateTime(dateObj) {
    return new Date(dateObj).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  }

  function formatINR(amount) {
    return '₹' + Number(amount || 0).toLocaleString('en-IN');
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, type) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const colors =
      type === 'error'
        ? 'bg-[#1F1517] border-[#ef4444]/50 text-[#F4F5F7]'
        : type === 'info'
          ? 'bg-[#171A1F] border-[#E86A17]/50 text-[#F4F5F7]'
          : 'bg-[#13201B] border-[#10b981]/50 text-[#F4F5F7]';

    const dotColor =
      type === 'error' ? 'bg-[#ef4444]' : type === 'info' ? 'bg-[#E86A17]' : 'bg-[#10b981]';

    const toast = document.createElement('div');
    toast.className = `toast-enter pointer-events-auto rounded-xl border px-4 py-3 shadow-2xl flex items-start gap-3 text-xs ${colors}`;
    toast.innerHTML = `
      <span class="w-2 h-2 rounded-full ${dotColor} mt-1 shrink-0"></span>
      <span class="leading-relaxed font-medium">${escapeHtml(message)}</span>
    `;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, 4200);
  }

  function setInlineFeedback(elId, message, kind) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (!message) {
      el.className = 'hidden rounded-lg px-4 py-3 text-xs font-medium';
      el.textContent = '';
      return;
    }
    const cls =
      kind === 'error'
        ? 'rounded-lg px-4 py-3 text-xs font-medium bg-[#ef4444]/10 border border-[#ef4444]/40 text-[#fca5a5]'
        : 'rounded-lg px-4 py-3 text-xs font-medium bg-[#10b981]/10 border border-[#10b981]/35 text-[#6ee7b7]';
    el.className = cls;
    el.textContent = message;
  }

  // =========================================================================
  // INITIALIZATION & EVENT WIRING
  // =========================================================================
  function init() {
    clearInitialInputs();
    renderServicePackages();
    renderSlots();
    renderCafeMenu();
    bindNavigationEvents();
    bindBookingWorkflowEvents();
    bindCafeEvents();
    bindBillAndPaymentEvents();
    bindAuthEvents();
    bindOwnerDashboardEvents();
    bindCafeDashboardEvents();
    bindCustomerNotificationEvents();
    bindFeedbackEvents();
    bindMobileNativeAppEvents();

    updateAuthHeaderUI();
    syncFeedbackNameFromSession();
    loadCustomerFeedback();
    renderServiceBill();
    renderCafeBill();
    updateMobileStickyBars();
    switchMobileAppTab('home');
    checkCustomerReadyOrders(false);
    initRealtimeSync();
    initScrollReveal();
  }

  function initRealtimeSync() {
    if (typeof DataLayer.subscribeRealtime !== 'function') return;
    DataLayer.subscribeRealtime({
      onGarageChange: () => {
        if (state.ownerLoggedIn) {
          loadOwnerDashboardData();
        }
        if (!state.ownerLoggedIn && !state.cafeStaffLoggedIn && state.vehicleReg && !state.serviceConfirmed) {
          triggerVisitHistoryCheck(state.vehicleReg);
        }
      },
      onCafeChange: () => {
        if (state.cafeStaffLoggedIn) {
          loadCafeDashboardData();
        }
        if (state.ownerLoggedIn) {
          loadOwnerDashboardData();
        }
        if (!state.ownerLoggedIn && !state.cafeStaffLoggedIn) {
          checkCustomerReadyOrders(true);
        }
      },
      onFeedbackChange: () => {
        loadCustomerFeedback();
      }
    });
  }

  function clearInitialInputs() {
    const idsToClear = [
      'vehicle-model',
      'vehicle-reg',
      'customer-name-input',
      'customer-mobile-input',
      'customer-otp-input',
      'owner-username-input',
      'owner-password-input',
      'cafe-username-input',
      'cafe-password-input',
      'owner-search-input',
      'cafe-dash-search'
    ];
    idsToClear.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
  }

  // =========================================================================
  // NAVIGATION & NATIVE MOBILE APP SCREEN SWITCHING
  // =========================================================================
  function isMobileAppViewport() {
    return window.innerWidth < 768;
  }

  function revealActiveMobileScreenElements(tab) {
    const selectors =
      tab === 'home'
        ? ['#mobile-home-app-screen .reveal', '#studio-lounge-section .reveal', '#testimonials-section .reveal']
        : tab === 'book'
          ? ['#services-section .reveal']
          : tab === 'cafe'
            ? ['#mini-cafe-section .reveal']
            : ['#bills-section .reveal', '#testimonials-section .reveal'];

    selectors.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => el.classList.add('is-visible'));
    });
  }

  function switchMobileAppTab(tabName, scrollTargetId) {
    const valid = ['home', 'book', 'cafe', 'bills'];
    const targetTab = valid.includes(tabName) ? tabName : 'home';
    state.activeMobileTab = targetTab;
    document.body.setAttribute('data-mobile-tab', targetTab);

    document.querySelectorAll('#mobile-bottom-nav [data-mobile-tab-target]').forEach((tab) => {
      const isMatch = tab.getAttribute('data-mobile-tab-target') === targetTab;
      tab.classList.toggle('is-active', isMatch);
      tab.classList.toggle('text-[#E86A17]', isMatch);
      tab.classList.toggle('text-[#9CA3AF]', !isMatch);
    });

    if (isMobileAppViewport()) {
      revealActiveMobileScreenElements(targetTab);
      if (scrollTargetId && scrollTargetId !== 'services-section' && scrollTargetId !== 'mini-cafe-section' && scrollTargetId !== 'hero-section') {
        requestAnimationFrame(() => {
          document.getElementById(scrollTargetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    }
  }

  function updateMobileStickyBars() {
    const summaryEl = document.getElementById('mobile-sticky-book-summary');
    const priceEl = document.getElementById('mobile-sticky-book-price');
    const confirmBookBtn = document.getElementById('mobile-sticky-confirm-booking-btn');

    const svcPrice = state.visitInfo && state.visitInfo.serviceFee > 0 ? state.visitInfo.serviceFee : getSelectedServiceBasePrice();
    if (summaryEl) {
      if (state.serviceType && state.selectedSlot) {
        summaryEl.textContent = `${state.serviceType} • ${state.selectedSlot}`;
      } else if (state.serviceType) {
        summaryEl.textContent = `${state.serviceType} • Pick a 2-hr slot`;
      } else if (state.vehicleType) {
        summaryEl.textContent = `${state.vehicleType} selected • Pick a service`;
      } else {
        summaryEl.textContent = 'Select vehicle, service & 2-hr slot';
      }
    }
    if (priceEl) {
      priceEl.textContent = formatINR(svcPrice);
    }
    if (confirmBookBtn) {
      confirmBookBtn.textContent = state.serviceConfirmed ? 'View Service Bill' : 'Confirm Booking';
    }

    const cafeItems = getSelectedCafeItems();
    const itemCount = cafeItems.reduce((sum, item) => sum + item.quantity, 0);
    const cafeSubtotal = cafeItems.reduce((sum, item) => sum + item.lineTotal, 0);

    const cafeCountEl = document.getElementById('mobile-sticky-cafe-count');
    const cafeSubEl = document.getElementById('mobile-sticky-cafe-subtotal');
    const viewCartBtn = document.getElementById('mobile-sticky-view-cart-btn');

    if (cafeCountEl) {
      cafeCountEl.textContent = `${itemCount} ${itemCount === 1 ? 'item' : 'items'} in Mini-Cafe cart`;
    }
    if (cafeSubEl) {
      cafeSubEl.textContent = formatINR(cafeSubtotal);
    }
    if (viewCartBtn) {
      viewCartBtn.textContent = `View Cart & Pay ${formatINR(cafeSubtotal)}`;
    }
  }

  function openMobileBillSheet(kind) {
    const sheet = document.getElementById('mobile-bill-sheet');
    if (!sheet) return;
    state.activeMobileBillSheetKind = kind === 'service' ? 'service' : 'cafe';

    const kickerEl = document.getElementById('mobile-sheet-kicker');
    const titleEl = document.getElementById('mobile-sheet-title');
    const metaEl = document.getElementById('mobile-sheet-meta');
    const itemsEl = document.getElementById('mobile-sheet-items');
    const totalEl = document.getElementById('mobile-sheet-total');
    const qrWrapEl = document.getElementById('mobile-sheet-qr-wrap');
    const qrNoteEl = document.getElementById('mobile-sheet-qr-note');
    const confirmBtn = document.getElementById('mobile-sheet-confirm-btn');

    if (state.activeMobileBillSheetKind === 'service') {
      const bill = buildCurrentServiceBillData();
      if (kickerEl) kickerEl.textContent = `Garage Service Bill • ${state.serviceConfirmed ? 'Confirmed' : 'Draft'}`;
      if (titleEl) titleEl.textContent = bill.invoiceId;
      if (metaEl) {
        metaEl.innerHTML = `
          <div class="flex justify-between"><span class="text-[#9CA3AF]">Vehicle</span><span class="font-semibold text-[#F4F5F7]">${escapeHtml(bill.vehicleType || '—')} ${bill.vehicleModel ? '• ' + escapeHtml(bill.vehicleModel) : ''}</span></div>
          <div class="flex justify-between"><span class="text-[#9CA3AF]">Reg. No</span><span class="font-semibold text-[#E86A17] uppercase">${escapeHtml(bill.vehicleReg || '—')}</span></div>
          <div class="flex justify-between"><span class="text-[#9CA3AF]">Slot</span><span class="font-semibold text-[#F4F5F7] tabular-nums">${escapeHtml(bill.slot || '—')}</span></div>
        `;
      }
      if (itemsEl) {
        itemsEl.innerHTML = `
          <div class="flex justify-between gap-2">
            <span class="text-[#F4F5F7] font-semibold">${escapeHtml(bill.serviceType || 'No service selected')}</span>
            <span class="text-[#E86A17] font-bold shrink-0 tabular-nums">${formatINR(bill.serviceFee)}</span>
          </div>
          <p class="text-[11px] text-[#9CA3AF]">${escapeHtml(bill.visitLabel || '')} • Mode: ${escapeHtml(bill.paymentMode)}</p>
        `;
      }
      if (totalEl) {
        totalEl.textContent = formatINR(bill.serviceFee);
        totalEl.className = 'font-display text-2xl font-bold text-[#E86A17] tabular-nums';
      }
      if (confirmBtn) {
        confirmBtn.textContent = state.serviceConfirmed ? 'Booking Confirmed' : 'Confirm Service';
      }
      if (bill.paymentMode === 'QR' && bill.serviceFee > 0) {
        qrWrapEl?.classList.remove('hidden');
        const upiUri = `upi://pay?pa=revlinevehicle@upi&pn=REVLINE%20VEHICLE&am=${bill.serviceFee}&cu=INR&tn=${encodeURIComponent(bill.invoiceId)}`;
        renderQRCode('mobile-sheet-qr-code', upiUri);
        if (qrNoteEl) qrNoteEl.textContent = `Scan UPI QR (${formatINR(bill.serviceFee)}) • revlinevehicle@upi`;
      } else {
        qrWrapEl?.classList.add('hidden');
      }
    } else {
      const bill = buildCurrentCafeBillData();
      if (kickerEl) kickerEl.textContent = `Mini-Cafe Cart & Bill • ${state.cafeConfirmed ? 'Confirmed' : 'Draft'}`;
      if (titleEl) titleEl.textContent = bill.invoiceId;
      if (metaEl) {
        metaEl.innerHTML = `
          <div class="flex justify-between"><span class="text-[#9CA3AF]">Customer</span><span class="font-semibold text-[#F4F5F7]">${escapeHtml(bill.customerName)}</span></div>
          <div class="flex justify-between"><span class="text-[#9CA3AF]">Payment Mode</span><span class="font-semibold text-[#D4A373]">${escapeHtml(bill.paymentMode)}</span></div>
        `;
      }
      if (itemsEl) {
        if (!bill.items || bill.items.length === 0) {
          itemsEl.innerHTML = '<p class="text-[#9CA3AF] text-center py-2">No items added yet. Tap + on any Mini-Cafe item.</p>';
        } else {
          itemsEl.innerHTML = bill.items
            .map(
              (item) => `
              <div class="flex justify-between gap-2">
                <span class="text-[#F4F5F7]"><strong class="text-[#D4A373] tabular-nums">${item.quantity}x</strong> ${escapeHtml(item.name)}</span>
                <span class="font-bold text-[#D4A373] tabular-nums shrink-0">${formatINR(item.lineTotal)}</span>
              </div>
            `
            )
            .join('');
        }
      }
      if (totalEl) {
        totalEl.textContent = formatINR(bill.cafeFee);
        totalEl.className = 'font-display text-2xl font-bold text-[#D4A373] tabular-nums';
      }
      if (confirmBtn) {
        confirmBtn.textContent = state.cafeConfirmed ? 'Order Confirmed' : 'Confirm Cafe Order';
      }
      if (bill.paymentMode === 'QR' && bill.cafeFee > 0) {
        qrWrapEl?.classList.remove('hidden');
        const upiUri = `upi://pay?pa=revlinecafe@upi&pn=REVLINE%20MINI-CAFE&am=${bill.cafeFee}&cu=INR&tn=${encodeURIComponent(bill.invoiceId)}`;
        renderQRCode('mobile-sheet-qr-code', upiUri);
        if (qrNoteEl) qrNoteEl.textContent = `Scan UPI QR (${formatINR(bill.cafeFee)}) • revlinecafe@upi`;
      } else {
        qrWrapEl?.classList.add('hidden');
      }
    }

    sheet.classList.remove('hidden');
  }

  function closeMobileBillSheet() {
    document.getElementById('mobile-bill-sheet')?.classList.add('hidden');
  }

  function openMobileOfferSheet() {
    document.getElementById('mobile-offer-sheet')?.classList.remove('hidden');
  }

  function closeMobileOfferSheet() {
    document.getElementById('mobile-offer-sheet')?.classList.add('hidden');
  }

  function bindMobileNativeAppEvents() {
    document.querySelectorAll('#mobile-bottom-nav [data-mobile-tab-target]').forEach((tab) => {
      tab.addEventListener('click', (e) => {
        e.preventDefault();
        const tabTarget = tab.getAttribute('data-mobile-tab-target');
        if (tabTarget) switchMobileAppTab(tabTarget);
      });
    });

    document.querySelectorAll('[data-mobile-switch-tab]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const tabTarget = btn.getAttribute('data-mobile-switch-tab');
        if (tabTarget) switchMobileAppTab(tabTarget);
      });
    });

    document.getElementById('mobile-sticky-confirm-booking-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      if (state.serviceConfirmed) {
        switchMobileAppTab('bills');
        return;
      }
      handleConfirmServiceClick();
    });

    document.getElementById('mobile-sticky-view-cart-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      openMobileBillSheet('cafe');
    });

    document.getElementById('svc-bill-quick-sheet-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      openMobileBillSheet('service');
    });

    document.getElementById('cafe-bill-quick-sheet-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      openMobileBillSheet('cafe');
    });

    const billSheet = document.getElementById('mobile-bill-sheet');
    if (billSheet) {
      billSheet.addEventListener('click', (e) => {
        if (e.target === billSheet) closeMobileBillSheet();
      });
    }
    document.getElementById('mobile-bill-sheet-close')?.addEventListener('click', closeMobileBillSheet);

    document.getElementById('mobile-sheet-confirm-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      const kind = state.activeMobileBillSheetKind;
      closeMobileBillSheet();
      if (kind === 'service') {
        handleConfirmServiceClick();
      } else {
        handleConfirmCafeClick();
      }
    });

    document.getElementById('mobile-sheet-pdf-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      if (state.activeMobileBillSheetKind === 'service') {
        handleDownloadServicePDF();
      } else {
        handleDownloadCafePDF();
      }
    });

    document.getElementById('mobile-sheet-open-bills-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      closeMobileBillSheet();
      switchMobileAppTab('bills');
    });

    const offerSheet = document.getElementById('mobile-offer-sheet');
    if (offerSheet) {
      offerSheet.addEventListener('click', (e) => {
        if (e.target === offerSheet) closeMobileOfferSheet();
      });
    }
    document.getElementById('mobile-open-offer-sheet-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      openMobileOfferSheet();
    });
    document.getElementById('mobile-offer-sheet-close')?.addEventListener('click', closeMobileOfferSheet);
    document.getElementById('mobile-offer-book-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      closeMobileOfferSheet();
      switchMobileAppTab('book');
    });
  }

  function setActiveMobileNavTab(sectionId) {
    const validTabs = ['hero-section', 'slot-booking-section', 'mini-cafe-section', 'bills-section'];
    if (!validTabs.includes(sectionId)) return;
    document.querySelectorAll('#mobile-bottom-nav .mobile-nav-tab').forEach((tab) => {
      const isMatch = tab.getAttribute('data-mobile-nav-tab') === sectionId;
      tab.classList.toggle('is-active', isMatch);
      tab.classList.toggle('text-[#E86A17]', isMatch);
      tab.classList.toggle('text-[#9CA3AF]', !isMatch);
    });
  }

  function bindNavigationEvents() {
    document.querySelectorAll('[data-scroll-target]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const targetId = btn.getAttribute('data-scroll-target');
        if (isMobileAppViewport()) {
          const tabMap = {
            'hero-section': 'home',
            'services-section': 'book',
            'slot-booking-section': 'book',
            'mini-cafe-section': 'cafe',
            'bills-section': 'bills'
          };
          switchMobileAppTab(tabMap[targetId] || 'home', targetId);
          closeMobileDrawer();
          return;
        }
        const targetEl = document.getElementById(targetId);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        setActiveMobileNavTab(targetId);
        closeMobileDrawer();
      });
    });

    if ('IntersectionObserver' in window) {
      const observedIds = ['hero-section', 'slot-booking-section', 'mini-cafe-section', 'bills-section'];
      const observer = new IntersectionObserver(
        (entries) => {
          if (isMobileAppViewport()) return;
          entries.forEach((entry) => {
            if (entry.isIntersecting && entry.target && entry.target.id) {
              setActiveMobileNavTab(entry.target.id);
            }
          });
        },
        { rootMargin: '-35% 0px -50% 0px', threshold: 0 }
      );
      observedIds.forEach((id) => {
        const el = document.getElementById(id);
        if (el) observer.observe(el);
      });
    }

    document.querySelectorAll('[data-footer-info]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const info = btn.getAttribute('data-footer-info');
        if (info) {
          showToast(info, 'info');
        }
      });
    });

    const mobileToggle = document.getElementById('mobile-menu-toggle');
    const mobileDrawer = document.getElementById('mobile-nav-drawer');
    if (mobileToggle && mobileDrawer) {
      mobileToggle.addEventListener('click', (e) => {
        e.preventDefault();
        const isHidden = mobileDrawer.classList.contains('hidden');
        mobileDrawer.classList.toggle('hidden', !isHidden);
        mobileToggle.setAttribute('aria-expanded', String(isHidden));
      });
    }
  }

  function closeMobileDrawer() {
    const mobileToggle = document.getElementById('mobile-menu-toggle');
    const mobileDrawer = document.getElementById('mobile-nav-drawer');
    if (mobileDrawer && !mobileDrawer.classList.contains('hidden')) {
      mobileDrawer.classList.add('hidden');
    }
    if (mobileToggle) {
      mobileToggle.setAttribute('aria-expanded', 'false');
    }
  }

  // =========================================================================
  // GARAGE BOOKING WORKFLOW (Steps 1-4)
  // =========================================================================
  function getSelectedServiceItem() {
    if (!state.serviceType) return null;
    for (const vType of ['Bike', 'Car']) {
      const match = SERVICE_CATALOG[vType].find((s) => s.name === state.serviceType);
      if (match) {
        return { ...match, vehicleType: vType };
      }
    }
    return null;
  }

  function getSelectedServiceBasePrice() {
    const item = getSelectedServiceItem();
    return item ? item.price : 0;
  }

  function getServiceIconSvg(svcName) {
    const name = String(svcName || '').toLowerCase();
    let symbolId = 'svc-badge-servicing';

    if (name.includes('ac ') || name.includes('gas')) {
      symbolId = 'svc-badge-ac-service';
    } else if (name.includes('chain')) {
      symbolId = 'svc-badge-bike-wash';
    } else if (name.includes('wash') || name.includes('vacuum')) {
      symbolId = 'svc-badge-car-wash';
    } else if (name.includes('ceramic')) {
      symbolId = 'svc-badge-bike-detail';
    } else if (name.includes('deep cleaning') || name.includes('wax') || name.includes('detailing')) {
      symbolId = 'svc-badge-car-detail';
    }

    return `
      <svg class="w-11 h-11 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
        <use href="#${symbolId}"></use>
      </svg>
    `;
  }

  function renderServicePackages() {
    const container = document.getElementById('services-grid');
    if (!container) return;
    const shouldReveal = !revealedDynamicSections.has('services');

    const renderGroup = (vType, gridColsCls) => {
      const items = SERVICE_CATALOG[vType] || [];
      const cardsHtml = items
        .map((svc, idx) => {
          const isSelected = state.serviceType === svc.name && (!state.vehicleType || state.vehicleType === vType);
          const delayCls = idx > 0 && idx <= 3 ? `reveal-delay-${idx}` : '';
          const revealCls = shouldReveal ? `reveal ${delayCls}` : '';
          return `
            <button
              type="button"
              data-service-type="${escapeHtml(svc.name)}"
              data-service-vehicle="${vType}"
              data-reveal-group="services"
              class="${revealCls} interactive-tile service-card transition-all duration-300 hover:-translate-y-1 hover:border-[#E86A17] active:scale-95 ${isSelected ? 'is-selected' : ''} rounded-xl p-5 text-left flex flex-col justify-between gap-4"
            >
              <div class="space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5">
                    <span class="inline-flex items-center justify-center shrink-0">
                      ${getServiceIconSvg(svc.name)}
                    </span>
                    <span class="px-2 py-0.5 rounded bg-[#1F242D] border border-[#2F3642] text-[10px] font-heading font-bold uppercase tracking-wider text-[#9CA3AF]">
                      ${vType}
                    </span>
                  </div>
                  <span class="shrink-0 px-2.5 py-0.5 rounded-md bg-[#1F242D] border border-[#2F3642] text-[10px] font-heading font-bold uppercase text-[#E86A17]">
                    2 Hours
                  </span>
                </div>
                <div>
                  <span class="font-display text-xl font-bold uppercase leading-snug block text-[#F4F5F7]">
                    ${escapeHtml(svc.name)}
                  </span>
                  <p class="text-xs text-[#9CA3AF] mt-1.5 leading-relaxed">
                    ${escapeHtml(svc.desc)}
                  </p>
                </div>
              </div>
              <div class="pt-3 border-t border-[#262B34] flex items-center justify-between text-xs">
                <span class="text-[#9CA3AF]">Base Rate</span>
                <span class="font-display text-lg font-bold text-[#F4F5F7] tabular-nums">${formatINR(svc.price)}</span>
              </div>
            </button>
          `;
        })
        .join('');

      return `
        <div>
          <div class="flex items-center justify-between mb-3">
            <span class="text-xs font-heading font-bold uppercase tracking-wider text-[#E86A17]">
              ${vType} Services
            </span>
            <span class="text-[11px] text-[#9CA3AF]">Excludes spare parts &amp; consumables</span>
          </div>
          <div class="grid ${gridColsCls} gap-4">
            ${cardsHtml}
          </div>
        </div>
      `;
    };

    if (state.vehicleType === 'Bike') {
      container.innerHTML = renderGroup('Bike', 'grid-cols-1 md:grid-cols-3');
    } else if (state.vehicleType === 'Car') {
      container.innerHTML = renderGroup('Car', 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4');
    } else {
      container.innerHTML =
        renderGroup('Bike', 'grid-cols-1 md:grid-cols-3') +
        renderGroup('Car', 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4');
    }

    observeDynamicReveals(container, 'services');
  }

  function bindBookingWorkflowEvents() {
    // Step 1: Vehicle Type
    document.querySelectorAll('[data-vehicle-type]').forEach((card) => {
      card.addEventListener('click', (e) => {
        e.preventDefault();
        const type = card.getAttribute('data-vehicle-type');
        state.vehicleType = type;

        const currentSvc = getSelectedServiceItem();
        if (currentSvc && currentSvc.vehicleType !== type) {
          state.serviceType = null;
        }

        state.visitInfo = DataLayer.computeVisitPricing(
          state.visitInfo.priorVisits || 0,
          getSelectedServiceBasePrice()
        );

        resetServiceConfirmationIfNeeded();
        updateVehicleCardsUI();
        renderServicePackages();
        updateServiceCardsUI();
        updateVisitDetectionBanner();
        renderServiceBill();
      });
    });

    // Step 2: Service Type (delegated for dynamic Bike/Car packages)
    const servicesGrid = document.getElementById('services-grid');
    if (servicesGrid) {
      servicesGrid.addEventListener('click', (e) => {
        const card = e.target.closest('[data-service-type]');
        if (!card) return;
        e.preventDefault();

        const service = card.getAttribute('data-service-type');
        const svcVehicle = card.getAttribute('data-service-vehicle');

        if (svcVehicle && state.vehicleType !== svcVehicle) {
          state.vehicleType = svcVehicle;
          updateVehicleCardsUI();
        }

        state.serviceType = service;
        state.visitInfo = DataLayer.computeVisitPricing(
          state.visitInfo.priorVisits || 0,
          getSelectedServiceBasePrice()
        );

        resetServiceConfirmationIfNeeded();
        renderServicePackages();
        updateServiceCardsUI();
        updateVisitDetectionBanner();
        renderServiceBill();
      });
    }

    // Step 3: Vehicle Make & Model
    const modelInput = document.getElementById('vehicle-model');
    if (modelInput) {
      modelInput.addEventListener('input', () => {
        state.vehicleModel = modelInput.value;
        resetServiceConfirmationIfNeeded();
        renderServiceBill();
      });
    }

    // Step 3: Registration Number (Auto-Uppercase, Trimmed + Live Visit Detection)
    const regInput = document.getElementById('vehicle-reg');
    if (regInput) {
      regInput.addEventListener('input', () => {
        const start = regInput.selectionStart;
        const end = regInput.selectionEnd;
        const upper = regInput.value.toUpperCase();
        if (regInput.value !== upper) {
          regInput.value = upper;
          if (typeof start === 'number' && typeof end === 'number') {
            regInput.setSelectionRange(start, end);
          }
        }
        state.vehicleReg = DataLayer.normalizeRegNumber(regInput.value);
        resetServiceConfirmationIfNeeded();
        triggerVisitHistoryCheck(state.vehicleReg);
      });

      regInput.addEventListener('blur', () => {
        const trimmedUpper = regInput.value.trim().toUpperCase();
        regInput.value = trimmedUpper;
        state.vehicleReg = DataLayer.normalizeRegNumber(trimmedUpper);
        triggerVisitHistoryCheck(state.vehicleReg);
      });
    }
  }

  function resetServiceConfirmationIfNeeded() {
    if (state.serviceConfirmed) {
      state.serviceConfirmed = false;
      state.confirmedServiceSnapshot = null;
      state.serviceInvoiceId = generateInvoiceId('SVC');
      state.serviceDateTime = formatDisplayDateTime(new Date());
      setInlineFeedback('svc-bill-feedback', '', '');
    }
  }

  function updateVehicleCardsUI() {
    const statusEl = document.getElementById('step1-status');
    if (statusEl) {
      statusEl.textContent = state.vehicleType ? `Selected: ${state.vehicleType}` : 'No vehicle selected';
      statusEl.className = state.vehicleType
        ? 'text-xs text-[#E86A17] font-semibold'
        : 'text-xs text-[#9CA3AF] font-medium';
    }

    document.querySelectorAll('[data-vehicle-type]').forEach((card) => {
      const isSelected = card.getAttribute('data-vehicle-type') === state.vehicleType;
      card.classList.toggle('is-selected', isSelected);
      const badge = card.querySelector('.vehicle-check');
      if (badge) {
        badge.textContent = isSelected ? 'Selected' : 'Select';
        badge.className = isSelected
          ? 'vehicle-check text-xs font-heading uppercase tracking-wider px-3 py-1 rounded-full bg-[#E86A17] text-[#0E1013] font-bold'
          : 'vehicle-check text-xs font-heading uppercase tracking-wider px-3 py-1 rounded-full border border-[#262B34] text-[#9CA3AF]';
      }
    });
  }

  function updateServiceCardsUI() {
    const statusEl = document.getElementById('step2-status');
    if (statusEl) {
      statusEl.textContent = state.serviceType
        ? `Selected: ${state.serviceType} (2 Hours)`
        : 'No service selected';
      statusEl.className = state.serviceType
        ? 'text-xs text-[#E86A17] font-semibold'
        : 'text-xs text-[#9CA3AF] font-medium';
    }

    document.querySelectorAll('[data-service-type]').forEach((card) => {
      const isSelected = card.getAttribute('data-service-type') === state.serviceType;
      card.classList.toggle('is-selected', isSelected);
    });
  }

  async function triggerVisitHistoryCheck(normalizedReg) {
    const seq = ++visitCheckSeq;
    const visitData = await DataLayer.checkVehicleVisits(normalizedReg, getSelectedServiceBasePrice());
    if (seq !== visitCheckSeq) return; // Discard stale async lookup

    if (visitData.error) {
      showToast(`Supabase Visit Check Error: ${visitData.error}`, 'error');
    }

    state.visitInfo = visitData;
    updateVisitDetectionBanner();
    renderServiceBill();
  }

  function updateVisitDetectionBanner() {
    const badge = document.getElementById('detected-visit-badge');
    const detail = document.getElementById('detected-visit-detail');
    const price = document.getElementById('detected-service-price');
    const banner = document.getElementById('visit-detection-banner');

    const basePrice = getSelectedServiceBasePrice();

    if (!state.vehicleReg) {
      if (badge) {
        badge.textContent = 'Awaiting Registration Number';
        badge.className = 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#1F242D] text-[#9CA3AF]';
      }
      if (detail) {
        detail.textContent =
          'Enter your vehicle registration number above to automatically detect 1st, 2nd (50% OFF), or 3rd+ visit pricing.';
      }
      if (price) price.textContent = formatINR(basePrice);
      if (banner) banner.classList.remove('border-[#E86A17]/60');
      return;
    }

    const v = state.visitInfo;
    if (v.visitNumber === 2) {
      if (badge) {
        badge.textContent = '2nd Visit — 50% OFF Applied!';
        badge.className = 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E86A17] text-[#0E1013]';
      }
      if (detail) {
        detail.textContent = basePrice > 0
          ? `${state.vehicleReg} has 1 prior confirmed visit. Automatic 50% loyalty discount applied (${formatINR(v.serviceFee)} instead of ${formatINR(basePrice)}, excl. spare parts).`
          : `${state.vehicleReg} has 1 prior confirmed visit — 50% OFF is ready! Select a service in Step 2 to see your discounted total.`;
      }
      if (banner) banner.classList.add('border-[#E86A17]/60');
    } else if (v.visitNumber >= 3) {
      if (badge) {
        badge.textContent = `${v.visitLabel} — Standard Charge`;
        badge.className = 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#1F242D] text-[#F4F5F7] border border-[#2F3642]';
      }
      if (detail) {
        detail.textContent = basePrice > 0
          ? `${state.vehicleReg} has ${v.priorVisits} prior confirmed visits. 3rd visit onwards uses standard 100% package rate (${formatINR(v.serviceFee)}).`
          : `${state.vehicleReg} has ${v.priorVisits} prior confirmed visits. Select a service in Step 2 to calculate standard package rate.`;
      }
      if (banner) banner.classList.remove('border-[#E86A17]/60');
    } else {
      if (badge) {
        badge.textContent = '1st Visit — Base Charge';
        badge.className = 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#1F242D] text-[#F4F5F7] border border-[#2F3642]';
      }
      if (detail) {
        detail.textContent = basePrice > 0
          ? `No prior service visits found for ${state.vehicleReg}. Base service charge applies (${formatINR(v.serviceFee)}). Next visit gets 50% OFF!`
          : `No prior service visits found for ${state.vehicleReg}. Select a service in Step 2 (next visit gets 50% OFF!).`;
      }
      if (banner) banner.classList.remove('border-[#E86A17]/60');
    }

    if (price) {
      price.textContent = formatINR(v.serviceFee);
    }
  }

  // Step 4: Slots (ALL AVAILABLE BY DEFAULT)
  function renderSlots() {
    const grid = document.getElementById('slots-grid');
    if (!grid) return;
    const shouldReveal = !revealedDynamicSections.has('slots');

    grid.innerHTML = TIME_SLOTS.map((slot, idx) => {
      const isSelected = state.selectedSlot === slot;
      const delayCls = idx > 0 && idx <= 4 ? `reveal-delay-${idx}` : '';
      const revealCls = shouldReveal ? `reveal ${delayCls}` : '';
      return `
        <button
          type="button"
          data-slot="${escapeHtml(slot)}"
          data-reveal-group="slots"
          class="${revealCls} slot-card transition-all duration-300 hover:-translate-y-1 hover:border-[#E86A17] active:scale-95 ${isSelected ? 'is-selected' : ''} rounded-xl p-5 text-left flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="slot-badge px-2.5 py-1 rounded-md text-[10px] font-heading font-bold uppercase tracking-wider border ${
              isSelected
                ? 'bg-[#0E1013] text-[#E86A17] border-[#0E1013]'
                : 'bg-[#10b981]/12 text-[#34d399] border-[#10b981]/30'
            }">
              ${isSelected ? 'SELECTED' : 'AVAILABLE'}
            </span>
            <span class="slot-subtext text-[11px] font-medium ${isSelected ? 'text-[#171A1F]' : 'text-[#9CA3AF]'}">
              2 Hrs
            </span>
          </div>
          <div>
            <span class="font-display text-lg font-bold tracking-wide block tabular-nums">
              ${escapeHtml(slot)}
            </span>
            <span class="slot-subtext text-[11px] mt-1 block ${isSelected ? 'text-[#171A1F] font-semibold' : 'text-[#9CA3AF]'}">
              ${isSelected ? 'Tap to deselect slot' : 'Click to reserve bay'}
            </span>
          </div>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('[data-slot]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const clickedSlot = btn.getAttribute('data-slot');
        state.selectedSlot = state.selectedSlot === clickedSlot ? null : clickedSlot;
        resetServiceConfirmationIfNeeded();
        renderSlots();
        updateSlotStatusUI();
        renderServiceBill();
      });
    });

    observeDynamicReveals(grid, 'slots');
    updateSlotStatusUI();
  }

  function updateSlotStatusUI() {
    const statusEl = document.getElementById('step4-status');
    if (!statusEl) return;
    if (state.selectedSlot) {
      statusEl.textContent = `Selected: ${state.selectedSlot}`;
      statusEl.className =
        'text-xs font-heading uppercase tracking-wider px-3 py-1.5 rounded-lg bg-[#E86A17]/15 border border-[#E86A17] text-[#E86A17] font-bold';
    } else {
      statusEl.textContent = 'No slot selected';
      statusEl.className =
        'text-xs font-heading uppercase tracking-wider px-3 py-1.5 rounded-lg bg-[#171A1F] border border-[#262B34] text-[#9CA3AF]';
    }
  }

  // =========================================================================
  // WAITING LOUNGE MINI-CAFE (Working +/- Quantity Controls)
  // =========================================================================
  function getCafeIconSvg(itemId) {
    if (itemId === 'cold_coffee' || itemId === 'iced_latte') {
      return `
        <svg class="w-5 h-5 text-[#D4A373]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M8 9h8l-1 11H9L8 9zM7 9h10M12 9V4l3-1" />
        </svg>
      `;
    }
    if (itemId === 'garlic_bread' || itemId === 'grilled_sandwich') {
      return `
        <svg class="w-5 h-5 text-[#D4A373]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M4 13l8-6 8 6v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4z" />
          <path stroke-linecap="round" stroke-linejoin="round" d="M4 14h16" />
        </svg>
      `;
    }
    if (itemId === 'combo_coffee_sandwich') {
      return `
        <svg class="w-5 h-5 text-[#D4A373]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M4 10h8v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-6zM12 11h1.5a1.5 1.5 0 0 1 0 3H12" />
          <path stroke-linecap="round" stroke-linejoin="round" d="M14 19h6l-3-5-3 5zM7 5v2M10 4v3" />
        </svg>
      `;
    }
    return `
      <svg class="w-5 h-5 text-[#D4A373]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" d="M4 9h12v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V9zM16 10h2a2 2 0 0 1 0 4h-2M7 4v2M11 4v2" />
      </svg>
    `;
  }

  function renderCafeMenu() {
    const grid = document.getElementById('cafe-menu-grid');
    if (!grid) return;
    const shouldReveal = !revealedDynamicSections.has('cafe');

    grid.innerHTML = CAFE_MENU.map((item, idx) => {
      const qty = state.cafeQuantities[item.id] || 0;
      const lineTotal = qty * item.price;
      const delayCls = idx % 4 > 0 ? `reveal-delay-${idx % 4}` : '';
      const revealCls = shouldReveal ? `reveal ${delayCls}` : '';

      return `
        <article
          data-reveal-group="cafe"
          class="${revealCls} industrial-card cafe-card transition-all duration-300 hover:-translate-y-1 hover:border-[#E86A17] rounded-2xl overflow-hidden flex flex-col justify-between ${
            qty > 0 ? 'border-[#D4A373]/60' : ''
          }"
        >
          <div class="relative w-full h-36 bg-gradient-to-br from-[#1F242D] via-[#171A1F] to-[#0E1013] overflow-hidden shrink-0">
            <img
              src="${escapeHtml(item.image || '')}"
              alt="${escapeHtml(item.name)}"
              loading="lazy"
              decoding="async"
              onerror="this.style.display='none'"
              class="w-full h-full object-cover rounded-t-xl"
            />
            <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#171A1F] via-[#171A1F]/40 to-transparent"></div>
            <span class="absolute top-3 left-3 px-2.5 py-0.5 rounded-md bg-[#0E1013]/85 backdrop-blur-sm border border-[#D4A373]/30 text-[10px] font-heading font-bold uppercase tracking-wider text-[#D4A373]">
              ${escapeHtml(item.tag)}
            </span>
            <span class="absolute bottom-2.5 right-3 px-2.5 py-0.5 rounded-md bg-[#0E1013]/85 backdrop-blur-sm border border-[#262B34] font-display text-lg font-bold text-[#F4F5F7] tabular-nums">
              ${formatINR(item.price)}
            </span>
          </div>

          <div class="p-5 flex-1 flex flex-col justify-between gap-5">
            <div>
              <div class="flex items-center gap-2.5 mb-2">
                <span class="w-9 h-9 rounded-lg bg-[#1F242D] border border-[#D4A373]/25 flex items-center justify-center shrink-0">
                  ${getCafeIconSvg(item.id)}
                </span>
                <h3 class="font-display text-xl font-bold uppercase tracking-wide text-[#F4F5F7]">${escapeHtml(item.name)}</h3>
              </div>
              <p class="text-xs text-[#9CA3AF] leading-relaxed">${escapeHtml(item.desc)}</p>
            </div>

            <div class="pt-4 border-t border-[#262B34] space-y-3">
              <div class="flex items-center justify-between">
                <span class="text-xs text-[#9CA3AF] font-medium">Quantity</span>
                <div class="inline-flex items-center gap-2 bg-[#0E1013] border border-[#262B34] rounded-lg p-1">
                  <button
                    type="button"
                    data-cafe-action="dec"
                    data-cafe-id="${item.id}"
                    aria-label="Decrease ${escapeHtml(item.name)} quantity"
                    class="w-8 h-8 rounded-md bg-[#1F242D] hover:bg-[#2A303B] text-[#F4F5F7] font-bold text-base flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer"
                  >
                    −
                  </button>
                  <span
                    id="cafe-qty-${item.id}"
                    class="w-8 text-center font-display text-base font-bold text-[#F4F5F7] tabular-nums"
                  >
                    ${qty}
                  </span>
                  <button
                    type="button"
                    data-cafe-action="inc"
                    data-cafe-id="${item.id}"
                    aria-label="Increase ${escapeHtml(item.name)} quantity"
                    class="w-8 h-8 rounded-md bg-[#E86A17] hover:bg-[#F27A2B] text-[#0E1013] font-bold text-base flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div class="flex items-center justify-between text-xs">
                <span class="text-[#9CA3AF]">Line Total</span>
                <span id="cafe-line-${item.id}" class="font-bold tabular-nums ${
                  qty > 0 ? 'text-[#D4A373]' : 'text-[#9CA3AF]'
                }">
                  ${formatINR(lineTotal)}
                </span>
              </div>
            </div>
          </div>
        </article>
      `;
    }).join('');

    observeDynamicReveals(grid, 'cafe');
    updateCafeSubtotalUI();
  }

  function bindCafeEvents() {
    const grid = document.getElementById('cafe-menu-grid');
    if (!grid) return;

    // Event delegation ensures +/- buttons are never blocked and never jump the page
    grid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cafe-action]');
      if (!btn) return;
      e.preventDefault();

      const action = btn.getAttribute('data-cafe-action');
      const id = btn.getAttribute('data-cafe-id');
      if (!id || !(id in state.cafeQuantities)) return;

      const current = state.cafeQuantities[id];
      const next = action === 'inc' ? current + 1 : Math.max(0, current - 1);
      if (next === current && action === 'dec') {
        return; // Already at minimum 0, keep button responsive without error
      }

      state.cafeQuantities[id] = next;

      if (state.cafeConfirmed) {
        state.cafeConfirmed = false;
        state.confirmedCafeSnapshot = null;
        state.cafeInvoiceId = generateInvoiceId('CAFE');
        state.cafeDateTime = formatDisplayDateTime(new Date());
        setInlineFeedback('cafe-bill-feedback', '', '');
      }

      renderCafeMenu();
      renderCafeBill();
    });
  }

  function getSelectedCafeItems() {
    return CAFE_MENU.map((item) => {
      const quantity = state.cafeQuantities[item.id] || 0;
      return {
        id: item.id,
        name: item.name,
        price: item.price,
        quantity,
        lineTotal: quantity * item.price
      };
    }).filter((item) => item.quantity > 0);
  }

  function getCafeSubtotal() {
    return getSelectedCafeItems().reduce((sum, item) => sum + item.lineTotal, 0);
  }

  function updateCafeSubtotalUI() {
    const subtotalEl = document.getElementById('cafe-live-subtotal');
    if (subtotalEl) {
      subtotalEl.textContent = formatINR(getCafeSubtotal());
    }
    updateMobileStickyBars();
  }

  // =========================================================================
  // SEPARATE BILLS, QR / CASH PAYMENT & REAL PDF DOWNLOAD
  // =========================================================================
  function bindBillAndPaymentEvents() {
    // Payment Mode Toggles
    document.querySelectorAll('[data-payment-target]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const target = btn.getAttribute('data-payment-target');
        const mode = btn.getAttribute('data-payment-mode');

        if (target === 'service') {
          state.servicePaymentMode = mode;
          resetServiceConfirmationIfNeeded();
          renderServiceBill();
        } else if (target === 'cafe') {
          state.cafePaymentMode = mode;
          if (state.cafeConfirmed) {
            state.cafeConfirmed = false;
            state.confirmedCafeSnapshot = null;
            state.cafeInvoiceId = generateInvoiceId('CAFE');
            state.cafeDateTime = formatDisplayDateTime(new Date());
            setInlineFeedback('cafe-bill-feedback', '', '');
          }
          renderCafeBill();
        }
      });
    });

    // Confirm Service Booking
    const confirmServiceBtn = document.getElementById('confirm-service-btn');
    if (confirmServiceBtn) {
      confirmServiceBtn.addEventListener('click', (e) => {
        e.preventDefault();
        handleConfirmServiceClick();
      });
    }

    // Download Service Bill (PDF)
    const downloadServicePdfBtn = document.getElementById('download-service-pdf-btn');
    if (downloadServicePdfBtn) {
      downloadServicePdfBtn.addEventListener('click', (e) => {
        e.preventDefault();
        handleDownloadServicePDF();
      });
    }

    // Confirm Cafe Order
    const confirmCafeBtn = document.getElementById('confirm-cafe-btn');
    if (confirmCafeBtn) {
      confirmCafeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        handleConfirmCafeClick();
      });
    }

    // Download Cafe Bill (PDF)
    const downloadCafePdfBtn = document.getElementById('download-cafe-pdf-btn');
    if (downloadCafePdfBtn) {
      downloadCafePdfBtn.addEventListener('click', (e) => {
        e.preventDefault();
        handleDownloadCafePDF();
      });
    }
  }

  function buildCurrentServiceBillData() {
    if (state.serviceConfirmed && state.confirmedServiceSnapshot) {
      return state.confirmedServiceSnapshot;
    }

    const customerName = state.customerSession ? state.customerSession.name : 'Guest (Login to confirm)';
    const customerMobile = state.customerSession ? state.customerSession.mobile : '';

    return {
      invoiceId: state.serviceInvoiceId,
      dateTimeStr: state.serviceDateTime,
      customerName,
      customerMobile,
      vehicleType: state.vehicleType,
      vehicleModel: state.vehicleModel.trim(),
      vehicleReg: state.vehicleReg,
      serviceType: state.serviceType,
      basePrice: getSelectedServiceBasePrice(),
      slot: state.selectedSlot,
      visitNumber: state.visitInfo.visitNumber,
      visitLabel: state.visitInfo.visitLabel,
      discountPercent: state.visitInfo.discountPercent,
      ruleSummary: state.visitInfo.ruleSummary,
      serviceFee: state.visitInfo.serviceFee,
      paymentMode: state.servicePaymentMode
    };
  }

  function renderServiceBill() {
    const bill = buildCurrentServiceBillData();

    setText('svc-bill-invoice-id', bill.invoiceId);
    setText('svc-bill-datetime', bill.dateTimeStr);
    setText(
      'svc-bill-customer',
      bill.customerMobile ? `${bill.customerName} (${bill.customerMobile})` : bill.customerName
    );
    setText('svc-bill-vehicle-type', bill.vehicleType || '—');
    setText('svc-bill-vehicle-model', bill.vehicleModel || '—');
    setText('svc-bill-vehicle-reg', bill.vehicleReg || '—');
    setText('svc-bill-service-type', bill.serviceType ? `${bill.serviceType} (2 Hours)` : '—');
    setText('svc-bill-slot', bill.slot || '—');
    setText(
      'svc-bill-visit-tier',
      bill.serviceFee > 0
        ? bill.discountPercent === 50
          ? `${bill.visitLabel} (50% OFF) — ${formatINR(bill.serviceFee)}`
          : `${bill.visitLabel} — ${formatINR(bill.serviceFee)}`
        : `${bill.visitLabel} — Select service`
    );
    setText('svc-bill-total', formatINR(bill.serviceFee));

    const pill = document.getElementById('svc-bill-status-pill');
    if (pill) {
      if (state.serviceConfirmed) {
        pill.textContent = 'Confirmed';
        pill.className = 'px-3 py-1 rounded-full text-xs font-bold bg-[#10b981]/15 text-[#34d399] border border-[#10b981]/35';
      } else {
        pill.textContent = 'Draft';
        pill.className = 'px-3 py-1 rounded-full text-xs font-semibold bg-[#1F242D] text-[#9CA3AF]';
      }
    }

    // Update payment buttons
    document.querySelectorAll('.svc-payment-btn').forEach((btn) => {
      btn.classList.toggle('is-selected', btn.getAttribute('data-payment-mode') === bill.paymentMode);
    });

    const qrPanel = document.getElementById('svc-qr-panel');
    const cashPanel = document.getElementById('svc-cash-panel');
    const qrBox = document.getElementById('svc-qr-code');
    const qrEmpty = document.getElementById('svc-qr-empty');
    const qrCaption = document.getElementById('svc-qr-caption');

    if (bill.paymentMode === 'QR') {
      qrPanel.classList.remove('hidden');
      cashPanel.classList.add('hidden');

      if (bill.serviceFee <= 0) {
        qrBox?.classList.add('hidden');
        qrCaption?.classList.add('hidden');
        qrEmpty?.classList.remove('hidden');
      } else {
        qrBox?.classList.remove('hidden');
        qrCaption?.classList.remove('hidden');
        qrEmpty?.classList.add('hidden');
        setText('svc-qr-amount', formatINR(bill.serviceFee));

        const upiUri = `upi://pay?pa=revlinevehicle@upi&pn=REVLINE%20VEHICLE&am=${bill.serviceFee}&cu=INR&tn=${encodeURIComponent(
          bill.invoiceId
        )}`;
        setText('svc-qr-upi-note', `UPI ID: revlinevehicle@upi • Ref: ${bill.invoiceId}`);

        if (state.lastServiceQrPayload !== upiUri) {
          renderQRCode('svc-qr-code', upiUri);
          state.lastServiceQrPayload = upiUri;
        }
      }
    } else {
      qrPanel.classList.add('hidden');
      cashPanel.classList.remove('hidden');
      setText('svc-cash-amount', formatINR(bill.serviceFee));
    }

    updateMobileStickyBars();
  }

  function buildCurrentCafeBillData() {
    if (state.cafeConfirmed && state.confirmedCafeSnapshot) {
      return state.confirmedCafeSnapshot;
    }

    const items = getSelectedCafeItems();
    const cafeFee = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const customerName = state.customerSession ? state.customerSession.name : 'Guest (Login to confirm)';
    const customerMobile = state.customerSession ? state.customerSession.mobile : '';

    return {
      invoiceId: state.cafeInvoiceId,
      dateTimeStr: state.cafeDateTime,
      customerName,
      customerMobile,
      items,
      cafeFee,
      paymentMode: state.cafePaymentMode
    };
  }

  function renderCafeBill() {
    const bill = buildCurrentCafeBillData();

    setText('cafe-bill-invoice-id', bill.invoiceId);
    setText('cafe-bill-datetime', bill.dateTimeStr);
    setText(
      'cafe-bill-customer',
      bill.customerMobile ? `${bill.customerName} (${bill.customerMobile})` : bill.customerName
    );
    setText('cafe-bill-total', formatINR(bill.cafeFee));

    const pill = document.getElementById('cafe-bill-status-pill');
    if (pill) {
      if (state.cafeConfirmed) {
        pill.textContent = 'Confirmed';
        pill.className = 'px-3 py-1 rounded-full text-xs font-bold bg-[#10b981]/15 text-[#34d399] border border-[#10b981]/35';
      } else {
        pill.textContent = 'Draft';
        pill.className = 'px-3 py-1 rounded-full text-xs font-semibold bg-[#1F242D] text-[#9CA3AF]';
      }
    }

    // Render ONLY items where quantity > 0
    const listEl = document.getElementById('cafe-bill-items-list');
    if (listEl) {
      if (bill.items.length === 0) {
        listEl.innerHTML = `
          <div class="px-4 py-6 text-center text-xs text-[#9CA3AF]">
            No cafe items added yet. Use the + / - buttons in the Mini-Cafe Lounge above.
          </div>
        `;
      } else {
        listEl.innerHTML = bill.items
          .map(
            (item) => `
            <div class="px-4 py-3 grid grid-cols-12 items-center text-xs">
              <span class="col-span-6 font-semibold text-[#F4F5F7] pr-2">${escapeHtml(item.name)}</span>
              <span class="col-span-2 text-right text-[#9CA3AF] tabular-nums">${item.quantity}</span>
              <span class="col-span-2 text-right text-[#9CA3AF] tabular-nums">${formatINR(item.price)}</span>
              <span class="col-span-2 text-right font-bold text-[#D4A373] tabular-nums">${formatINR(item.lineTotal)}</span>
            </div>
          `
          )
          .join('');
      }
    }

    // Payment mode buttons
    document.querySelectorAll('.cafe-payment-btn').forEach((btn) => {
      btn.classList.toggle('is-selected', btn.getAttribute('data-payment-mode') === bill.paymentMode);
    });

    const qrPanel = document.getElementById('cafe-qr-panel');
    const cashPanel = document.getElementById('cafe-cash-panel');
    const qrBox = document.getElementById('cafe-qr-code');
    const qrEmpty = document.getElementById('cafe-qr-empty');
    const qrCaption = document.getElementById('cafe-qr-caption');

    if (bill.paymentMode === 'QR') {
      qrPanel.classList.remove('hidden');
      cashPanel.classList.add('hidden');

      if (bill.cafeFee <= 0) {
        qrBox.classList.add('hidden');
        qrCaption.classList.add('hidden');
        qrEmpty.classList.remove('hidden');
      } else {
        qrBox.classList.remove('hidden');
        qrCaption.classList.remove('hidden');
        qrEmpty.classList.add('hidden');
        setText('cafe-qr-amount', formatINR(bill.cafeFee));

        const upiUri = `upi://pay?pa=revlinecafe@upi&pn=REVLINE%20MINI-CAFE&am=${bill.cafeFee}&cu=INR&tn=${encodeURIComponent(
          bill.invoiceId
        )}`;
        setText('cafe-qr-upi-note', `UPI ID: revlinecafe@upi • Ref: ${bill.invoiceId}`);

        if (state.lastCafeQrPayload !== upiUri) {
          renderQRCode('cafe-qr-code', upiUri);
          state.lastCafeQrPayload = upiUri;
        }
      }
    } else {
      qrPanel.classList.add('hidden');
      cashPanel.classList.remove('hidden');
      setText('cafe-cash-amount', formatINR(bill.cafeFee));
    }
  }

  function renderQRCode(containerId, payload) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    if (typeof window.QRCode === 'function') {
      new window.QRCode(container, {
        text: payload,
        width: 148,
        height: 148,
        colorDark: '#0E1013',
        colorLight: '#ffffff',
        correctLevel: window.QRCode.CorrectLevel.M
      });
    } else {
      container.innerHTML = `<div class="w-[148px] h-[148px] flex items-center justify-center text-[11px] text-[#0E1013] font-semibold text-center p-2">QR Generator Offline</div>`;
    }
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function validateServiceBookingInputs() {
    if (!state.vehicleType) return 'Please select a Vehicle Type (Car or Bike) in Step 1.';
    if (!state.serviceType) return 'Please select a Service Type in Step 2.';
    if (!state.vehicleModel.trim()) return 'Please enter your Vehicle Make & Model in Step 3.';
    if (!state.vehicleReg || state.vehicleReg.length < 4) {
      return 'Please enter a valid Vehicle Registration Number in Step 3.';
    }
    if (!state.selectedSlot) return 'Please select a 2-hour Time Slot in Step 4.';
    return null;
  }

  async function handleConfirmServiceClick() {
    if (state.serviceConfirmed) {
      showToast('This Garage Service Booking is already confirmed.', 'info');
      return;
    }

    const validationError = validateServiceBookingInputs();
    if (validationError) {
      setInlineFeedback('svc-bill-feedback', validationError, 'error');
      showToast(validationError, 'error');
      return;
    }

    setInlineFeedback('svc-bill-feedback', '', '');

    if (!state.customerSession) {
      state.pendingAction = 'service';
      openLoginView(
        'customer',
        'Complete Customer OTP Login to confirm your Garage Service Booking automatically.'
      );
      return;
    }

    await confirmServiceBooking();
  }

  async function confirmServiceBooking() {
    const now = new Date();
    const basePrice = getSelectedServiceBasePrice();
    const visitPricing = await DataLayer.checkVehicleVisits(state.vehicleReg, basePrice);
    if (visitPricing.error) {
      const errMsg = `Supabase Error checking vehicle visits: ${visitPricing.error}`;
      setInlineFeedback('svc-bill-feedback', errMsg, 'error');
      showToast(errMsg, 'error');
      return;
    }

    state.visitInfo = visitPricing;

    const snapshot = {
      invoiceId: state.serviceInvoiceId,
      dateTimeStr: formatDisplayDateTime(now),
      customerName: state.customerSession.name,
      customerMobile: state.customerSession.mobile,
      vehicleType: state.vehicleType,
      vehicleModel: state.vehicleModel.trim(),
      vehicleReg: state.vehicleReg,
      serviceType: state.serviceType,
      basePrice,
      slot: state.selectedSlot,
      visitNumber: visitPricing.visitNumber,
      visitLabel: visitPricing.visitLabel,
      discountPercent: visitPricing.discountPercent,
      ruleSummary: visitPricing.ruleSummary,
      serviceFee: visitPricing.serviceFee,
      paymentMode: state.servicePaymentMode,
      createdAt: now.toISOString()
    };

    const { error } = await DataLayer.saveBooking(snapshot);
    if (error) {
      const errMsg = `Supabase Error saving booking: ${error}`;
      setInlineFeedback('svc-bill-feedback', errMsg, 'error');
      showToast(errMsg, 'error');
      return;
    }

    state.serviceConfirmed = true;
    state.confirmedServiceSnapshot = snapshot;
    state.serviceDateTime = snapshot.dateTimeStr;

    // Refresh vehicle visit count in step 3 while preserving confirmed bill snapshot
    const refreshedVisit = await DataLayer.checkVehicleVisits(state.vehicleReg, basePrice);
    if (!refreshedVisit.error) {
      state.visitInfo = refreshedVisit;
      updateVisitDetectionBanner();
    }

    renderServiceBill();

    const msg = `Saved to Supabase! Service Booking Confirmed — Invoice ${snapshot.invoiceId} (${snapshot.vehicleReg}).`;
    setInlineFeedback('svc-bill-feedback', msg, 'success');
    showToast(msg, 'success');

    if (isMobileAppViewport()) {
      switchMobileAppTab('bills');
    }
  }

  async function handleConfirmCafeClick() {
    if (state.cafeConfirmed) {
      showToast('This Mini-Cafe Order is already confirmed.', 'info');
      return;
    }

    const items = getSelectedCafeItems();
    if (items.length === 0) {
      const msg = 'Please add at least one item in the Mini-Cafe Lounge before confirming.';
      setInlineFeedback('cafe-bill-feedback', msg, 'error');
      showToast(msg, 'error');
      return;
    }

    setInlineFeedback('cafe-bill-feedback', '', '');

    if (!state.customerSession) {
      state.pendingAction = 'cafe';
      openLoginView(
        'customer',
        'Complete Customer OTP Login to confirm your Mini-Cafe Lounge Order automatically.'
      );
      return;
    }

    await confirmCafeOrder();
  }

  async function confirmCafeOrder() {
    const items = getSelectedCafeItems();
    const cafeFee = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const now = new Date();

    const snapshot = {
      invoiceId: state.cafeInvoiceId,
      dateTimeStr: formatDisplayDateTime(now),
      customerName: state.customerSession.name,
      customerMobile: state.customerSession.mobile,
      items,
      cafeFee,
      paymentMode: state.cafePaymentMode,
      status: 'Pending',
      readyAt: null,
      createdAt: now.toISOString()
    };

    const { error } = await DataLayer.saveCafeOrder(snapshot);
    if (error) {
      const errMsg = `Supabase Error saving Mini-Cafe order: ${error}`;
      setInlineFeedback('cafe-bill-feedback', errMsg, 'error');
      showToast(errMsg, 'error');
      return;
    }

    state.cafeConfirmed = true;
    state.confirmedCafeSnapshot = snapshot;
    state.cafeDateTime = snapshot.dateTimeStr;
    if (!state.sessionCafeOrderIds.includes(snapshot.invoiceId)) {
      state.sessionCafeOrderIds.push(snapshot.invoiceId);
    }

    renderCafeBill();

    const msg = `Saved to Supabase! Mini-Cafe Order Confirmed — Order ${snapshot.invoiceId} (${formatINR(cafeFee)}).`;
    setInlineFeedback('cafe-bill-feedback', msg, 'success');
    showToast(msg, 'success');

    if (isMobileAppViewport()) {
      switchMobileAppTab('bills');
    }
  }

  function handleDownloadServicePDF() {
    const bill = buildCurrentServiceBillData();
    if (!state.serviceConfirmed) {
      const validationError = validateServiceBookingInputs();
      if (validationError) {
        setInlineFeedback('svc-bill-feedback', validationError, 'error');
        showToast(validationError, 'error');
        return;
      }
    }

    try {
      PDFGen.downloadServiceBillPDF(bill);
      showToast(`Downloaded REVLINE-Service-Bill-${bill.invoiceId}.pdf`, 'success');
    } catch (err) {
      showToast(err.message || 'Unable to generate Service PDF.', 'error');
    }
  }

  function handleDownloadCafePDF() {
    const bill = buildCurrentCafeBillData();
    if (!bill.items || bill.items.length === 0) {
      const msg = 'Add at least one item in the Mini-Cafe Lounge to download a Cafe PDF bill.';
      setInlineFeedback('cafe-bill-feedback', msg, 'error');
      showToast(msg, 'error');
      return;
    }

    try {
      PDFGen.downloadCafeBillPDF(bill);
      showToast(`Downloaded REVLINE-Cafe-Bill-${bill.invoiceId}.pdf`, 'success');
    } catch (err) {
      showToast(err.message || 'Unable to generate Cafe PDF.', 'error');
    }
  }

  // =========================================================================
  // DEDICATED LOGIN PAGE VIEW (Customer OTP & Owner Login)
  // =========================================================================
  function bindAuthEvents() {
    const headerLoginBtn = document.getElementById('header-login-btn');
    if (headerLoginBtn) {
      headerLoginBtn.addEventListener('click', (e) => {
        e.preventDefault();
        state.pendingAction = null;
        openLoginView('customer');
      });
    }

    const mobileHeaderLoginBtn = document.getElementById('mobile-header-login-btn');
    if (mobileHeaderLoginBtn) {
      mobileHeaderLoginBtn.addEventListener('click', (e) => {
        e.preventDefault();
        state.pendingAction = null;
        openLoginView('customer');
      });
    }

    const handleCustomerLogout = (e) => {
      e.preventDefault();
      state.customerSession = null;
      state.sessionCafeOrderIds = [];
      state.matchedRegisteredCustomer = null;
      state.otpSent = false;
      DataLayer.saveCustomerSession(null);

      const mobEl = document.getElementById('customer-mobile-input');
      const namEl = document.getElementById('customer-name-input');
      const otpEl = document.getElementById('customer-otp-input');
      if (mobEl) mobEl.value = '';
      if (namEl) namEl.value = '';
      if (otpEl) otpEl.value = '';

      updateAuthHeaderUI();
      renderServiceBill();
      renderCafeBill();
      hideCustomerReadyBanner();
      showToast('Logged out of customer account.', 'info');
    };

    const headerLogoutBtn = document.getElementById('header-logout-btn');
    if (headerLogoutBtn) {
      headerLogoutBtn.addEventListener('click', handleCustomerLogout);
    }

    const mobileHeaderLogoutBtn = document.getElementById('mobile-header-logout-btn');
    if (mobileHeaderLogoutBtn) {
      mobileHeaderLogoutBtn.addEventListener('click', handleCustomerLogout);
    }

    const loginViewEl = document.getElementById('login-page-view');
    if (loginViewEl) {
      loginViewEl.addEventListener('click', (e) => {
        if (isMobileAppViewport() && !e.target.closest('.mobile-login-sheet-wrapper')) {
          state.pendingAction = null;
          closeLoginView();
        }
      });
    }

    const backBtn = document.getElementById('back-to-website-btn');
    if (backBtn) {
      backBtn.addEventListener('click', (e) => {
        e.preventDefault();
        state.pendingAction = null;
        closeLoginView();
      });
    }

    const tabCustomer = document.getElementById('tab-customer-login');
    const tabOwner = document.getElementById('tab-owner-login');
    const tabCafe = document.getElementById('tab-cafe-login');
    if (tabCustomer) {
      tabCustomer.addEventListener('click', (e) => {
        e.preventDefault();
        switchLoginTab('customer');
      });
    }
    if (tabOwner) {
      tabOwner.addEventListener('click', (e) => {
        e.preventDefault();
        switchLoginTab('owner');
      });
    }
    if (tabCafe) {
      tabCafe.addEventListener('click', (e) => {
        e.preventDefault();
        switchLoginTab('cafe');
      });
    }

    // Customer Sign Up vs Returning Login mode toggle
    const modeSignupBtn = document.getElementById('customer-mode-signup');
    const modeLoginBtn = document.getElementById('customer-mode-login');
    const switchSignupBtn = document.getElementById('switch-to-signup-btn');
    if (modeSignupBtn) {
      modeSignupBtn.addEventListener('click', (e) => {
        e.preventDefault();
        setCustomerAuthMode('signup', true);
      });
    }
    if (modeLoginBtn) {
      modeLoginBtn.addEventListener('click', (e) => {
        e.preventDefault();
        setCustomerAuthMode('login', true);
      });
    }
    if (switchSignupBtn) {
      switchSignupBtn.addEventListener('click', (e) => {
        e.preventDefault();
        setCustomerAuthMode('signup', true);
        document.getElementById('customer-name-input')?.focus();
      });
    }

    // Mobile input: keep digits only and auto-detect returning registered customers
    const mobileInput = document.getElementById('customer-mobile-input');
    if (mobileInput) {
      mobileInput.addEventListener('input', () => {
        const cleaned = mobileInput.value.replace(/\D/g, '').slice(0, 10);
        if (mobileInput.value !== cleaned) {
          mobileInput.value = cleaned;
        }
        evaluateCustomerMobileLookup(cleaned);
      });
    }

    const otpInput = document.getElementById('customer-otp-input');
    if (otpInput) {
      otpInput.addEventListener('input', () => {
        otpInput.value = otpInput.value.replace(/\D/g, '').slice(0, 4);
      });
    }

    const sendOtpBtn = document.getElementById('send-otp-btn');
    if (sendOtpBtn) {
      sendOtpBtn.addEventListener('click', (e) => {
        e.preventDefault();
        handleSendOtp();
      });
    }

    const directLoginBtn = document.getElementById('direct-customer-login-btn');
    if (directLoginBtn) {
      directLoginBtn.addEventListener('click', (e) => {
        e.preventDefault();
        handleDirectCustomerLogin();
      });
    }

    const verifyOtpBtn = document.getElementById('verify-otp-btn');
    if (verifyOtpBtn) {
      verifyOtpBtn.addEventListener('click', (e) => {
        e.preventDefault();
        handleVerifyOtp();
      });
    }

    const resetCustomersBtn = document.getElementById('reset-registered-customers-btn');
    if (resetCustomersBtn) {
      resetCustomersBtn.addEventListener('click', (e) => {
        e.preventDefault();
        handleResetDemoCustomers();
      });
    }

    const ownerSubmitBtn = document.getElementById('owner-login-submit-btn');
    if (ownerSubmitBtn) {
      ownerSubmitBtn.addEventListener('click', (e) => {
        e.preventDefault();
        handleOwnerLogin();
      });
    }

    const cafeSubmitBtn = document.getElementById('cafe-login-submit-btn');
    if (cafeSubmitBtn) {
      cafeSubmitBtn.addEventListener('click', (e) => {
        e.preventDefault();
        handleCafeLogin();
      });
    }

    // Smooth Enter-key support on auth fields without any form reload/scroll jump
    const mobileEl = document.getElementById('customer-mobile-input');
    if (mobileEl) {
      mobileEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (state.customerAuthMode === 'login' || state.matchedRegisteredCustomer) {
            handleDirectCustomerLogin();
          } else {
            handleSendOtp();
          }
        }
      });
    }
    if (otpInput) {
      otpInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleVerifyOtp();
        }
      });
    }
    const ownerPassEl = document.getElementById('owner-password-input');
    if (ownerPassEl) {
      ownerPassEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleOwnerLogin();
        }
      });
    }
    const cafePassEl = document.getElementById('cafe-password-input');
    if (cafePassEl) {
      cafePassEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleCafeLogin();
        }
      });
    }
  }

  function openLoginView(defaultTab, pendingMessage) {
    closeMobileDrawer();
    const loginView = document.getElementById('login-page-view');
    const pendingBox = document.getElementById('login-pending-notice');
    const pendingText = document.getElementById('login-pending-text');

    if (pendingMessage && pendingBox && pendingText) {
      pendingText.textContent = pendingMessage;
      pendingBox.classList.remove('hidden');
    } else if (pendingBox) {
      pendingBox.classList.add('hidden');
    }

    // Reset transient errors & OTP UI cleanly
    setAuthError('customer-login-error', '');
    setAuthError('owner-login-error', '');
    setAuthError('cafe-login-error', '');

    state.otpSent = false;
    state.matchedRegisteredCustomer = null;

    setCustomerAuthMode('signup', false);

    const existingMobile = (document.getElementById('customer-mobile-input')?.value || '').trim();
    if (/^\d{10}$/.test(existingMobile)) {
      evaluateCustomerMobileLookup(existingMobile);
    }

    switchLoginTab(defaultTab || 'customer');

    if (loginView) {
      loginView.classList.remove('hidden');
      loginView.scrollTop = 0;
    }
  }

  function closeLoginView() {
    const loginView = document.getElementById('login-page-view');
    if (loginView) loginView.classList.add('hidden');
  }

  function switchLoginTab(tab) {
    const tabCustomer = document.getElementById('tab-customer-login');
    const tabOwner = document.getElementById('tab-owner-login');
    const tabCafe = document.getElementById('tab-cafe-login');
    const panelCustomer = document.getElementById('panel-customer-login');
    const panelOwner = document.getElementById('panel-owner-login');
    const panelCafe = document.getElementById('panel-cafe-login');

    const activeCls =
      'py-2.5 px-2 rounded-lg text-[11px] sm:text-xs font-heading font-bold uppercase tracking-wider bg-[#E86A17] text-[#0E1013] transition-colors cursor-pointer';
    const inactiveCls =
      'py-2.5 px-2 rounded-lg text-[11px] sm:text-xs font-heading font-bold uppercase tracking-wider text-[#9CA3AF] hover:text-[#F4F5F7] transition-colors cursor-pointer';

    tabCustomer.className = tab === 'customer' ? activeCls : inactiveCls;
    tabOwner.className = tab === 'owner' ? activeCls : inactiveCls;
    tabCafe.className = tab === 'cafe' ? activeCls : inactiveCls;

    panelCustomer.classList.toggle('hidden', tab !== 'customer');
    panelOwner.classList.toggle('hidden', tab !== 'owner');
    panelCafe.classList.toggle('hidden', tab !== 'cafe');
  }

  function setAuthError(id, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    if (!msg) {
      el.classList.add('hidden');
      el.textContent = '';
    } else {
      el.classList.remove('hidden');
      el.textContent = msg;
    }
  }

  function setCustomerAuthMode(mode, userTriggered) {
    // If an already-registered customer is currently matched, keep them in direct login mode
    if (mode === 'signup' && state.matchedRegisteredCustomer && userTriggered) {
      state.customerAuthMode = 'login';
      updateCustomerAuthModeUI();
      showToast(
        `${state.matchedRegisteredCustomer.mobile} is already OTP-verified. Direct Login is ready without OTP.`,
        'info'
      );
      return;
    }

    state.customerAuthMode = mode === 'login' ? 'login' : 'signup';
    state.otpSent = false;
    setAuthError('customer-login-error', '');
    updateCustomerAuthModeUI();
  }

  async function evaluateCustomerMobileLookup(mobile) {
    const seq = ++mobileLookupSeq;
    setAuthError('customer-login-error', '');

    if (!/^\d{10}$/.test(mobile)) {
      state.matchedRegisteredCustomer = null;
      state.otpSent = false;
      updateCustomerAuthModeUI();
      return;
    }

    const { profile, error } = await DataLayer.findRegisteredCustomer(mobile);
    if (seq !== mobileLookupSeq) return;

    if (error) {
      setAuthError('customer-login-error', `Supabase Error: ${error}`);
      showToast(`Supabase Customers Lookup Error: ${error}`, 'error');
      return;
    }

    if (profile) {
      state.matchedRegisteredCustomer = profile;
      state.customerAuthMode = 'login';
      state.otpSent = false;

      const nameInput = document.getElementById('customer-name-input');
      if (nameInput && profile.name) {
        nameInput.value = profile.name;
      }
    } else {
      state.matchedRegisteredCustomer = null;
    }

    updateCustomerAuthModeUI();
  }

  function updateCustomerAuthModeUI() {
    const modeSignupBtn = document.getElementById('customer-mode-signup');
    const modeLoginBtn = document.getElementById('customer-mode-login');
    const nameGroup = document.getElementById('customer-name-group');
    const sendOtpBtn = document.getElementById('send-otp-btn');
    const directLoginBtn = document.getElementById('direct-customer-login-btn');
    const otpBox = document.getElementById('otp-verification-box');
    const banner = document.getElementById('customer-recognition-banner');
    const bannerText = document.getElementById('customer-recognition-text');
    const switchSignupBtn = document.getElementById('switch-to-signup-btn');

    const activeModeCls =
      'py-2 px-3 rounded-lg text-[11px] font-heading font-bold uppercase tracking-wider bg-[#1F242D] text-[#F4F5F7] border border-[#E86A17]/70 transition-colors cursor-pointer';
    const inactiveModeCls =
      'py-2 px-3 rounded-lg text-[11px] font-heading font-bold uppercase tracking-wider text-[#9CA3AF] hover:text-[#F4F5F7] border border-transparent transition-colors cursor-pointer';

    const isRegistered = Boolean(state.matchedRegisteredCustomer);
    const isLoginMode = state.customerAuthMode === 'login' || isRegistered;
    const mobileVal = (document.getElementById('customer-mobile-input')?.value || '').trim();

    if (modeSignupBtn) modeSignupBtn.className = isLoginMode ? inactiveModeCls : activeModeCls;
    if (modeLoginBtn) modeLoginBtn.className = isLoginMode ? activeModeCls : inactiveModeCls;

    if (isLoginMode) {
      // Never show Send OTP or OTP box in Direct Login or for returning customers
      sendOtpBtn?.classList.add('hidden');
      otpBox?.classList.add('hidden');
      directLoginBtn?.classList.remove('hidden');

      if (isRegistered) {
        nameGroup?.classList.remove('hidden');
        if (banner && bannerText) {
          banner.className =
            'rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between gap-3 bg-[#10b981]/10 border border-[#10b981]/35 text-[#6ee7b7]';
          bannerText.textContent = `Verified customer found (${state.matchedRegisteredCustomer.name}). Direct Login enabled — no OTP needed.`;
        }
        switchSignupBtn?.classList.add('hidden');
      } else {
        nameGroup?.classList.add('hidden');
        if (/^\d{10}$/.test(mobileVal)) {
          if (banner && bannerText) {
            banner.className =
              'rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between gap-3 bg-[#E86A17]/10 border border-[#E86A17]/35 text-[#D4A373]';
            bannerText.textContent = 'Mobile not verified yet. Switch to Sign Up to verify with OTP first.';
          }
          switchSignupBtn?.classList.remove('hidden');
        } else {
          banner?.classList.add('hidden');
          switchSignupBtn?.classList.add('hidden');
        }
      }
    } else {
      // Sign Up Mode (New Users)
      nameGroup?.classList.remove('hidden');
      directLoginBtn?.classList.add('hidden');
      sendOtpBtn?.classList.remove('hidden');
      if (sendOtpBtn) sendOtpBtn.textContent = state.otpSent ? 'Resend OTP' : 'Send OTP';
      otpBox?.classList.toggle('hidden', !state.otpSent);

      if (/^\d{10}$/.test(mobileVal)) {
        if (banner && bannerText) {
          banner.className =
            'rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between gap-3 bg-[#0E1013] border border-[#262B34] text-[#9CA3AF]';
          bannerText.textContent = 'New mobile number — verify once via OTP to create your account.';
        }
        switchSignupBtn?.classList.add('hidden');
      } else {
        banner?.classList.add('hidden');
        switchSignupBtn?.classList.add('hidden');
      }
    }
  }

  function handleResetDemoCustomers() {
    state.matchedRegisteredCustomer = null;
    state.otpSent = false;
    state.customerAuthMode = 'signup';

    const mobileEl = document.getElementById('customer-mobile-input');
    const nameEl = document.getElementById('customer-name-input');
    const otpEl = document.getElementById('customer-otp-input');
    if (mobileEl) mobileEl.value = '';
    if (nameEl) nameEl.value = '';
    if (otpEl) otpEl.value = '';

    setAuthError('customer-login-error', '');
    updateCustomerAuthModeUI();
    showToast('Customer form cleared.', 'info');
  }

  async function handleSendOtp() {
    const name = document.getElementById('customer-name-input').value.trim();
    const mobile = document.getElementById('customer-mobile-input').value.trim();

    if (!/^\d{10}$/.test(mobile)) {
      setAuthError('customer-login-error', 'Please enter a valid 10-digit mobile number.');
      return;
    }

    const { profile: existing, error } = await DataLayer.findRegisteredCustomer(mobile);
    if (error) {
      setAuthError('customer-login-error', `Supabase Error: ${error}`);
      showToast(`Supabase Error: ${error}`, 'error');
      return;
    }

    if (existing) {
      await evaluateCustomerMobileLookup(mobile);
      showToast('This number is already verified. Use the Login button directly.', 'info');
      return;
    }

    if (!name) {
      setAuthError('customer-login-error', 'Please enter your full name to sign up.');
      return;
    }

    setAuthError('customer-login-error', '');
    state.otpSent = true;
    updateCustomerAuthModeUI();

    const otpInput = document.getElementById('customer-otp-input');
    if (otpInput) {
      otpInput.value = '';
      otpInput.focus();
    }

    showToast(`OTP sent to ${mobile}. Use demo OTP: ${DEMO_OTP}`, 'info');
  }

  async function handleDirectCustomerLogin() {
    const mobile = document.getElementById('customer-mobile-input').value.trim();
    if (!/^\d{10}$/.test(mobile)) {
      setAuthError('customer-login-error', 'Please enter your registered 10-digit mobile number.');
      return;
    }

    const { profile, error } = await DataLayer.findRegisteredCustomer(mobile);
    if (error) {
      setAuthError('customer-login-error', `Supabase Error: ${error}`);
      showToast(`Supabase Error: ${error}`, 'error');
      return;
    }

    if (!profile) {
      state.matchedRegisteredCustomer = null;
      updateCustomerAuthModeUI();
      setAuthError(
        'customer-login-error',
        'This mobile number has not verified OTP yet. Please switch to Sign Up to verify via OTP first.'
      );
      return;
    }

    setAuthError('customer-login-error', '');
    const nameInputVal = document.getElementById('customer-name-input').value.trim();
    const finalName = nameInputVal || profile.name;

    await completeCustomerSignIn(finalName, profile.mobile, `Welcome back, ${finalName}! Logged in directly.`);
  }

  async function handleVerifyOtp() {
    const name = document.getElementById('customer-name-input').value.trim();
    const mobile = document.getElementById('customer-mobile-input').value.trim();
    const otp = document.getElementById('customer-otp-input').value.trim();

    if (!name || !/^\d{10}$/.test(mobile)) {
      setAuthError('customer-login-error', 'Please verify your name and 10-digit mobile number.');
      return;
    }
    if (otp !== DEMO_OTP) {
      setAuthError('customer-login-error', `Invalid OTP. Please enter ${DEMO_OTP} to verify.`);
      return;
    }

    setAuthError('customer-login-error', '');

    const { error } = await DataLayer.registerCustomerProfile(name, mobile);
    if (error) {
      setAuthError('customer-login-error', `Supabase Error: ${error}`);
      showToast(`Supabase Error creating customer: ${error}`, 'error');
      return;
    }

    await completeCustomerSignIn(
      name,
      mobile,
      `Saved to Supabase! Account verified for ${name}. Next time you can log in directly without OTP.`
    );
  }

  async function completeCustomerSignIn(name, mobile, welcomeMessage) {
    state.customerSession = {
      role: 'customer',
      name,
      mobile
    };
    DataLayer.saveCustomerSession(state.customerSession);

    // Reset transient auth state
    state.otpSent = false;
    state.matchedRegisteredCustomer = null;
    const otpInput = document.getElementById('customer-otp-input');
    if (otpInput) otpInput.value = '';
    updateCustomerAuthModeUI();

    updateAuthHeaderUI();
    closeLoginView();
    renderServiceBill();
    renderCafeBill();

    showToast(welcomeMessage || `Welcome, ${name}! Logged in successfully.`, 'success');

    // Automatically complete pending confirmation if triggered by Confirm button
    const action = state.pendingAction;
    state.pendingAction = null;

    if (action === 'service') {
      await confirmServiceBooking();
      if (isMobileAppViewport()) {
        switchMobileAppTab('bills');
      } else {
        document.getElementById('bills-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } else if (action === 'cafe') {
      await confirmCafeOrder();
      if (isMobileAppViewport()) {
        switchMobileAppTab('bills');
      } else {
        document.getElementById('bills-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    await checkCustomerReadyOrders(true);
  }

  function updateAuthHeaderUI() {
    const loginBtn = document.getElementById('header-login-btn');
    const badge = document.getElementById('header-customer-badge');
    const nameEl = document.getElementById('header-customer-name');
    const mobileEl = document.getElementById('header-customer-mobile');

    const mobileLoginBtn = document.getElementById('mobile-header-login-btn');
    const mobileBadge = document.getElementById('mobile-header-customer-badge');
    const mobileNameEl = document.getElementById('mobile-header-customer-name');

    if (state.customerSession) {
      loginBtn?.classList.add('hidden');
      badge?.classList.remove('hidden');
      badge?.classList.add('flex');
      if (nameEl) nameEl.textContent = state.customerSession.name;
      if (mobileEl) mobileEl.textContent = state.customerSession.mobile;

      mobileLoginBtn?.classList.add('hidden');
      mobileBadge?.classList.remove('hidden');
      mobileBadge?.classList.add('flex');
      if (mobileNameEl) mobileNameEl.textContent = state.customerSession.name;
    } else {
      loginBtn?.classList.remove('hidden');
      badge?.classList.add('hidden');
      badge?.classList.remove('flex');

      mobileLoginBtn?.classList.remove('hidden');
      mobileBadge?.classList.add('hidden');
      mobileBadge?.classList.remove('flex');
    }

    syncFeedbackNameFromSession();
  }

  async function handleOwnerLogin() {
    const username = document.getElementById('owner-username-input').value.trim();
    const password = document.getElementById('owner-password-input').value;

    if (username !== OWNER_CREDENTIALS.username || password !== OWNER_CREDENTIALS.password) {
      setAuthError('owner-login-error', 'Invalid Owner credentials. Use Owner Name: owner & Password: admin123.');
      return;
    }

    setAuthError('owner-login-error', '');
    state.pendingAction = null;
    state.ownerLoggedIn = true;

    // Clear password field
    document.getElementById('owner-password-input').value = '';

    closeLoginView();
    enterOwnerDashboardMode();
    await loadOwnerDashboardData();
    showToast('Signed in to REVLINE Owner Dashboard.', 'success');
  }

  async function handleCafeLogin() {
    const username = document.getElementById('cafe-username-input').value.trim();
    const password = document.getElementById('cafe-password-input').value;

    if (username !== CAFE_CREDENTIALS.username || password !== CAFE_CREDENTIALS.password) {
      setAuthError('cafe-login-error', 'Invalid Mini-Cafe credentials. Use Username: cafe & Password: cafe123.');
      return;
    }

    setAuthError('cafe-login-error', '');
    state.pendingAction = null;
    state.cafeStaffLoggedIn = true;
    state.ownerLoggedIn = false;

    document.getElementById('cafe-password-input').value = '';

    closeLoginView();
    enterCafeDashboardMode();
    await loadCafeDashboardData();
    showToast('Signed in to Mini-Cafe Orders Dashboard.', 'success');
  }

  // =========================================================================
  // OWNER DASHBOARD (Main Header Completely Hidden)
  // =========================================================================
  function enterOwnerDashboardMode() {
    document.getElementById('site-header')?.classList.add('hidden');
    document.getElementById('customer-app-view')?.classList.add('hidden');
    document.getElementById('cafe-dashboard-view')?.classList.add('hidden');
    document.getElementById('owner-dashboard-view')?.classList.remove('hidden');
  }

  function exitOwnerDashboardMode() {
    state.ownerLoggedIn = false;
    document.getElementById('owner-dashboard-view')?.classList.add('hidden');
    document.getElementById('site-header')?.classList.remove('hidden');
    document.getElementById('customer-app-view')?.classList.remove('hidden');
    checkCustomerReadyOrders(true);
  }

  function bindOwnerDashboardEvents() {
    const logoutBtn = document.getElementById('owner-logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        exitOwnerDashboardMode();
        showToast('Logged out of Owner Dashboard.', 'info');
      });
    }

    const refreshBtn = document.getElementById('owner-refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        await loadOwnerDashboardData();
        showToast('Dashboard records refreshed.', 'info');
      });
    }

    const searchInput = document.getElementById('owner-search-input');
    const serviceFilter = document.getElementById('owner-service-filter');
    const paymentFilter = document.getElementById('owner-payment-filter');

    [searchInput, serviceFilter, paymentFilter].forEach((el) => {
      if (!el) return;
      el.addEventListener('input', renderOwnerTable);
      el.addEventListener('change', renderOwnerTable);
    });
  }

  async function loadOwnerDashboardData() {
    const { serviceBookings, cafeOrders, combined, source, error } = await DataLayer.fetchAllBookings();
    if (error) {
      setText('owner-data-source', 'Supabase Error');
      showToast(`Supabase Error loading Owner Dashboard: ${error}`, 'error');
      return;
    }

    state.ownerRecords = combined;
    state.ownerDataSource = source;

    setText('owner-data-source', 'Supabase Live');

    const serviceRevenue = serviceBookings.reduce((sum, b) => sum + Number(b.serviceFee || 0), 0);
    const cafeRevenue = cafeOrders.reduce((sum, o) => sum + Number(o.cafeFee || 0), 0);
    const combinedRevenue = serviceRevenue + cafeRevenue;

    setText('kpi-total-bookings', String(combined.length));
    setText(
      'kpi-bookings-breakdown',
      `${serviceBookings.length} Service • ${cafeOrders.length} Mini-Cafe`
    );
    setText('kpi-service-revenue', formatINR(serviceRevenue));
    setText('kpi-cafe-revenue', formatINR(cafeRevenue));
    setText('kpi-combined-revenue', formatINR(combinedRevenue));

    renderOwnerTable();
  }

  function renderOwnerTable() {
    const searchVal = (document.getElementById('owner-search-input')?.value || '').trim().toLowerCase();
    const serviceFilter = document.getElementById('owner-service-filter')?.value || 'ALL';
    const paymentFilter = document.getElementById('owner-payment-filter')?.value || 'ALL';

    const filtered = state.ownerRecords.filter((rec) => {
      // Search by Customer Name, Mobile, or Vehicle Reg Number
      if (searchVal) {
        const hay = `${rec.customerName || ''} ${rec.customerMobile || ''} ${rec.vehicleReg || ''}`.toLowerCase();
        if (!hay.includes(searchVal)) return false;
      }

      // Service Type filter
      if (serviceFilter !== 'ALL') {
        if (serviceFilter === 'CAFE_ONLY') {
          if (rec.recordType !== 'cafe') return false;
        } else {
          if (rec.recordType !== 'service' || rec.serviceType !== serviceFilter) return false;
        }
      }

      // Payment Mode filter
      if (paymentFilter !== 'ALL' && rec.paymentMode !== paymentFilter) {
        return false;
      }

      return true;
    });

    setText('owner-table-count', `${filtered.length} ${filtered.length === 1 ? 'record' : 'records'}`);

    const tbody = document.getElementById('owner-records-tbody');
    const emptyState = document.getElementById('owner-empty-state');
    if (!tbody || !emptyState) return;

    if (filtered.length === 0) {
      tbody.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }

    emptyState.classList.add('hidden');
    tbody.innerHTML = filtered
      .map((rec) => {
        const isService = rec.recordType === 'service';
        const cafeItemsText =
          !isService && Array.isArray(rec.items) && rec.items.length > 0
            ? rec.items.map((i) => `${escapeHtml(i.name)} × ${i.quantity}`).join(', ')
            : '—';

        const paymentBadge =
          rec.paymentMode === 'QR'
            ? '<span class="px-2 py-0.5 rounded bg-[#E86A17]/15 text-[#E86A17] font-bold">QR</span>'
            : '<span class="px-2 py-0.5 rounded bg-[#10b981]/15 text-[#34d399] font-bold">Cash</span>';

        const serviceFeeCell = isService
          ? `<span class="font-semibold text-[#F4F5F7]">${escapeHtml(rec.visitLabel || '')}</span><br><span class="text-[#E86A17] font-bold tabular-nums">${formatINR(rec.serviceFee)}</span>`
          : '—';

        const serviceTypeBadge = isService
          ? `<span class="px-2 py-0.5 rounded bg-[#1F242D] text-[#F4F5F7] font-semibold">${escapeHtml(rec.serviceType)}</span>`
          : '<span class="px-2 py-0.5 rounded bg-[#D4A373]/15 text-[#D4A373] font-semibold">Mini-Cafe</span>';

        return `
          <tr class="hover:bg-[#1C2027] transition-colors align-top">
            <td class="py-3.5 px-4 font-semibold text-[#F4F5F7] whitespace-nowrap">${escapeHtml(rec.customerName)}</td>
            <td class="py-3.5 px-4 text-[#9CA3AF] tabular-nums whitespace-nowrap">${escapeHtml(rec.customerMobile)}</td>
            <td class="py-3.5 px-4 text-[#F4F5F7] whitespace-nowrap">${isService ? escapeHtml(rec.vehicleType) : '—'}</td>
            <td class="py-3.5 px-4 text-[#9CA3AF]">${isService ? escapeHtml(rec.vehicleModel) : '—'}</td>
            <td class="py-3.5 px-4 font-semibold text-[#F4F5F7] tracking-wider uppercase whitespace-nowrap">${isService ? escapeHtml(rec.vehicleReg) : '—'}</td>
            <td class="py-3.5 px-4 whitespace-nowrap">${serviceTypeBadge}</td>
            <td class="py-3.5 px-4 text-[#9CA3AF] tabular-nums whitespace-nowrap">${isService ? escapeHtml(rec.slot) : '—'}</td>
            <td class="py-3.5 px-4 whitespace-nowrap">${serviceFeeCell}</td>
            <td class="py-3.5 px-4 text-[#9CA3AF] min-w-[200px]">${cafeItemsText}</td>
            <td class="py-3.5 px-4 font-bold tabular-nums whitespace-nowrap ${!isService ? 'text-[#D4A373]' : 'text-[#9CA3AF]'}">${
              !isService ? formatINR(rec.cafeFee) : '—'
            }</td>
            <td class="py-3.5 px-4 whitespace-nowrap">${paymentBadge}</td>
            <td class="py-3.5 px-4 text-[#9CA3AF] tabular-nums whitespace-nowrap">${escapeHtml(
              formatDisplayDateTime(rec.createdAt)
            )}</td>
          </tr>
        `;
      })
      .join('');
  }

  // =========================================================================
  // MINI-CAFE KITCHEN / ORDERS DASHBOARD (Main Header Completely Hidden)
  // =========================================================================
  function enterCafeDashboardMode() {
    document.getElementById('site-header')?.classList.add('hidden');
    document.getElementById('customer-app-view')?.classList.add('hidden');
    document.getElementById('owner-dashboard-view')?.classList.add('hidden');
    document.getElementById('cafe-dashboard-view')?.classList.remove('hidden');
  }

  function exitCafeDashboardMode() {
    state.cafeStaffLoggedIn = false;
    document.getElementById('cafe-dashboard-view')?.classList.add('hidden');
    document.getElementById('site-header')?.classList.remove('hidden');
    document.getElementById('customer-app-view')?.classList.remove('hidden');
    checkCustomerReadyOrders(true);
  }

  function bindCafeDashboardEvents() {
    const logoutBtn = document.getElementById('cafe-dash-logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        exitCafeDashboardMode();
        showToast('Logged out of Mini-Cafe Orders Dashboard.', 'info');
      });
    }

    const refreshBtn = document.getElementById('cafe-dash-refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        await loadCafeDashboardData();
        showToast('Mini-Cafe orders refreshed.', 'info');
      });
    }

    const searchInput = document.getElementById('cafe-dash-search');
    if (searchInput) {
      searchInput.addEventListener('input', renderCafeOrdersGrid);
    }

    document.querySelectorAll('[data-cafe-status-filter]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        state.cafeDashStatusFilter = btn.getAttribute('data-cafe-status-filter') || 'ALL';
        document.querySelectorAll('.cafe-filter-btn').forEach((b) => {
          const active = b.getAttribute('data-cafe-status-filter') === state.cafeDashStatusFilter;
          b.className = active
            ? 'cafe-filter-btn px-4 py-2.5 rounded-lg text-xs font-heading font-bold uppercase tracking-wider bg-[#E86A17] text-[#0E1013] cursor-pointer'
            : 'cafe-filter-btn px-4 py-2.5 rounded-lg text-xs font-heading font-bold uppercase tracking-wider bg-[#1F242D] text-[#9CA3AF] hover:text-[#F4F5F7] cursor-pointer';
        });
        renderCafeOrdersGrid();
      });
    });

    const grid = document.getElementById('cafe-orders-grid');
    if (grid) {
      grid.addEventListener('click', async (e) => {
        const completeBtn = e.target.closest('[data-cafe-complete]');
        if (completeBtn) {
          e.preventDefault();
          const invoiceId = completeBtn.getAttribute('data-cafe-complete');
          if (invoiceId) {
            await handleMarkCafeOrderComplete(invoiceId);
          }
          return;
        }

        const alertBtn = e.target.closest('[data-cafe-alert]');
        if (alertBtn) {
          e.preventDefault();
          const invoiceId = alertBtn.getAttribute('data-cafe-alert');
          if (invoiceId) {
            handleSendWhatsAppAlert(invoiceId);
          }
        }
      });
    }
  }

  async function loadCafeDashboardData() {
    const { cafeOrders, source, error } = await DataLayer.fetchCafeOrders();
    if (error) {
      setText('cafe-dash-data-source', 'Supabase Error');
      showToast(`Supabase Error loading Mini-Cafe orders: ${error}`, 'error');
      return;
    }

    state.cafeOrders = cafeOrders;
    state.cafeDashDataSource = source;

    setText('cafe-dash-data-source', 'Supabase Live');

    const total = cafeOrders.length;
    const readyCount = cafeOrders.filter((o) => o.status === 'Ready').length;
    const pendingCount = total - readyCount;

    setText('cafe-hdr-pending', String(pendingCount));
    setText('cafe-hdr-ready', String(readyCount));
    setText('cafe-hdr-total', String(total));

    setText('cafe-kpi-pending', String(pendingCount));
    setText('cafe-kpi-ready', String(readyCount));
    setText('cafe-kpi-total', String(total));

    renderCafeOrdersGrid();
  }

  function renderCafeOrdersGrid() {
    const grid = document.getElementById('cafe-orders-grid');
    const emptyState = document.getElementById('cafe-dash-empty-state');
    if (!grid || !emptyState) return;

    const searchVal = (document.getElementById('cafe-dash-search')?.value || '').trim().toLowerCase();

    const filtered = state.cafeOrders.filter((order) => {
      if (state.cafeDashStatusFilter !== 'ALL' && order.status !== state.cafeDashStatusFilter) {
        return false;
      }
      if (searchVal) {
        const hay = `${order.invoiceId || ''} ${order.customerName || ''} ${order.customerMobile || ''}`.toLowerCase();
        if (!hay.includes(searchVal)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      grid.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }

    emptyState.classList.add('hidden');
    grid.innerHTML = filtered
      .map((order) => {
        const isReady = order.status === 'Ready';
        const statusBadge = isReady
          ? '<span class="px-3 py-1 rounded-full text-[11px] font-heading font-bold uppercase tracking-wider bg-[#10b981]/15 text-[#34d399] border border-[#10b981]/35">Ready</span>'
          : '<span class="px-3 py-1 rounded-full text-[11px] font-heading font-bold uppercase tracking-wider bg-[#E86A17]/15 text-[#E86A17] border border-[#E86A17]/40">Preparing / Pending</span>';

        const paymentBadge =
          order.paymentMode === 'QR'
            ? '<span class="px-2 py-0.5 rounded bg-[#E86A17]/15 text-[#E86A17] font-bold">QR</span>'
            : '<span class="px-2 py-0.5 rounded bg-[#10b981]/15 text-[#34d399] font-bold">Cash</span>';

        const itemsHtml = Array.isArray(order.items)
          ? order.items
              .map(
                (item) => `
              <div class="flex items-center justify-between py-2 border-b border-[#232832] last:border-b-0 text-xs">
                <span class="text-[#F4F5F7] font-medium">
                  <span class="text-[#D4A373] font-bold tabular-nums">${item.quantity}x</span>
                  ${escapeHtml(item.name)}
                </span>
                <span class="font-bold text-[#F4F5F7] tabular-nums">${formatINR(item.lineTotal)}</span>
              </div>
            `
              )
              .join('')
          : '';

        const actionArea = isReady
          ? `
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div class="text-xs text-[#34d399] font-semibold flex items-center gap-1.5">
                <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                <span>Customer Notified${order.readyAt ? ' • ' + escapeHtml(formatDisplayDateTime(order.readyAt)) : ''}</span>
              </div>
              <button
                type="button"
                data-cafe-alert="${escapeHtml(order.invoiceId)}"
                class="btn-secondary px-4 py-2.5 rounded-xl text-xs font-heading font-semibold uppercase tracking-wider cursor-pointer"
              >
                Send WhatsApp / SMS Alert
              </button>
            </div>
          `
          : `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                data-cafe-complete="${escapeHtml(order.invoiceId)}"
                class="btn-primary py-3 px-4 rounded-xl text-xs font-heading uppercase tracking-wider cursor-pointer"
              >
                Mark Complete &amp; Notify Customer
              </button>
              <button
                type="button"
                data-cafe-alert="${escapeHtml(order.invoiceId)}"
                class="btn-secondary py-3 px-4 rounded-xl text-xs font-heading font-semibold uppercase tracking-wider cursor-pointer"
              >
                Send WhatsApp / SMS Alert
              </button>
            </div>
          `;

        return `
          <article class="industrial-card rounded-2xl p-6 flex flex-col justify-between gap-5 ${
            isReady ? 'border-[#10b981]/35' : 'border-[#E86A17]/40'
          }">
            <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#262B34]">
              <div>
                <span class="text-xs font-heading font-bold tracking-wider uppercase text-[#D4A373] tabular-nums block">
                  ${escapeHtml(order.invoiceId)}
                </span>
                <span class="text-[11px] text-[#9CA3AF] tabular-nums block mt-0.5">
                  ${escapeHtml(formatDisplayDateTime(order.createdAt))}
                </span>
              </div>
              ${statusBadge}
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3 bg-[#0E1013] border border-[#262B34] rounded-xl px-4 py-3 text-xs">
              <div>
                <span class="text-[#9CA3AF] block text-[11px]">Customer</span>
                <span class="font-bold text-[#F4F5F7] text-sm">${escapeHtml(order.customerName)}</span>
              </div>
              <div class="text-right">
                <span class="text-[#9CA3AF] block text-[11px]">Mobile</span>
                <span class="font-semibold text-[#D4A373] tabular-nums text-sm">${escapeHtml(order.customerMobile)}</span>
              </div>
            </div>

            <div class="rounded-xl bg-[#0E1013] border border-[#262B34] px-4 py-2">
              ${itemsHtml}
            </div>

            <div class="flex items-center justify-between bg-[#13161B] border border-[#262B34] rounded-xl px-4 py-3">
              <div class="flex items-center gap-2 text-xs">
                <span class="text-[#9CA3AF]">Payment:</span>
                ${paymentBadge}
              </div>
              <div class="text-right">
                <span class="text-[11px] text-[#9CA3AF] uppercase font-heading tracking-wider mr-2">Total Cafe Bill</span>
                <span class="font-display text-2xl font-bold text-[#D4A373] tabular-nums">${formatINR(order.cafeFee)}</span>
              </div>
            </div>

            ${actionArea}
          </article>
        `;
      })
      .join('');
  }

  async function handleMarkCafeOrderComplete(invoiceId) {
    const { order, error } = await DataLayer.markCafeOrderReady(invoiceId);
    if (error) {
      showToast(`Supabase Error updating order status: ${error}`, 'error');
      return;
    }

    await loadCafeDashboardData();

    const targetLabel = order ? `${order.customerName} (${order.customerMobile})` : invoiceId;
    showToast(
      `Saved to Supabase! Order ${invoiceId} marked Ready & customer notified (${targetLabel}): "Aapka Mini-Cafe order ready ho gaya hai!"`,
      'success'
    );
  }

  function handleSendWhatsAppAlert(invoiceId) {
    const order = state.cafeOrders.find((o) => o.invoiceId === invoiceId);
    if (!order) return;

    const alertText = `Hello ${order.customerName}, Aapka Mini-Cafe order (${order.invoiceId}) ready ho gaya hai! Please collect it from the Waiting Lounge Mini-Cafe counter.`;

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(alertText).catch(() => {});
    }

    const cleanMobile = String(order.customerMobile || '').replace(/\D/g, '');
    const waUrl = `https://wa.me/91${cleanMobile}?text=${encodeURIComponent(alertText)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');

    showToast(`WhatsApp / SMS alert prepared & copied for ${order.customerName} (${order.customerMobile}).`, 'info');
  }

  // =========================================================================
  // CUSTOMER LIVE ORDER READY NOTIFICATION
  // =========================================================================
  function bindCustomerNotificationEvents() {
    const dismissBtn = document.getElementById('customer-ready-dismiss-btn');
    if (dismissBtn) {
      dismissBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (state.activeReadyOrderId) {
          DataLayer.dismissReadyOrderId(state.activeReadyOrderId);
        }
        hideCustomerReadyBanner();
      });
    }

    // Live cross-tab sync when Mini-Cafe Staff marks an order Ready in another tab
    window.addEventListener('storage', (e) => {
      if (e.key && e.key.includes('revline_cafe_orders')) {
        checkCustomerReadyOrders(true);
        if (state.cafeStaffLoggedIn) {
          loadCafeDashboardData();
        }
        if (state.ownerLoggedIn) {
          loadOwnerDashboardData();
        }
      }
    });

    // Periodic refresh while customer view is visible (supports Supabase multi-device updates)
    setInterval(() => {
      if (!state.ownerLoggedIn && !state.cafeStaffLoggedIn) {
        checkCustomerReadyOrders(true);
      }
    }, 4000);
  }

  async function checkCustomerReadyOrders(notifyWithToast) {
    if (state.ownerLoggedIn || state.cafeStaffLoggedIn) return;

    const { cafeOrders, error } = await DataLayer.fetchCafeOrders();
    if (error) return;
    const dismissedIds = DataLayer.getDismissedReadyIds();
    const customerMobile = state.customerSession ? state.customerSession.mobile : null;

    const matchingReadyOrders = cafeOrders.filter((order) => {
      if (order.status !== 'Ready') return false;
      if (dismissedIds.includes(order.invoiceId)) return false;

      const matchesLoggedInCustomer = customerMobile && order.customerMobile === customerMobile;
      const matchesSessionOrder = state.sessionCafeOrderIds.includes(order.invoiceId);
      return Boolean(matchesLoggedInCustomer || matchesSessionOrder);
    });

    if (matchingReadyOrders.length === 0) {
      hideCustomerReadyBanner();
      return;
    }

    // Show the newest ready order for this customer
    const readyOrder = matchingReadyOrders[0];
    showCustomerReadyBanner(readyOrder);

    if (notifyWithToast && !state.announcedReadyToastIds.has(readyOrder.invoiceId)) {
      state.announcedReadyToastIds.add(readyOrder.invoiceId);
      showToast(
        `Aapka Mini-Cafe order (${readyOrder.invoiceId}) ready ho gaya hai! Please collect it from the Waiting Lounge Mini-Cafe counter.`,
        'success'
      );
    }
  }

  function showCustomerReadyBanner(order) {
    const banner = document.getElementById('customer-ready-notification-banner');
    const orderIdEl = document.getElementById('customer-ready-order-id');
    const itemsEl = document.getElementById('customer-ready-items-list');
    if (!banner) return;

    state.activeReadyOrderId = order.invoiceId;
    if (orderIdEl) orderIdEl.textContent = `Order ${order.invoiceId}`;
    if (itemsEl) {
      const itemsSummary = Array.isArray(order.items)
        ? order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')
        : '';
      itemsEl.textContent = itemsSummary ? `Items: ${itemsSummary}` : '';
    }

    banner.classList.remove('hidden');
  }

  function hideCustomerReadyBanner() {
    const banner = document.getElementById('customer-ready-notification-banner');
    state.activeReadyOrderId = null;
    if (banner) banner.classList.add('hidden');
  }

  // =========================================================================
  // CUSTOMER FEEDBACK SUBMISSION & LIVE REVIEWS DISPLAY
  // =========================================================================
  function syncFeedbackNameFromSession() {
    const nameInput = document.getElementById('feedback-name-input');
    if (!nameInput) return;
    if (state.customerSession && state.customerSession.name) {
      if (!nameInput.value.trim()) {
        nameInput.value = state.customerSession.name;
      }
    }
  }

  function updateFeedbackStarsUI() {
    const rating = Math.min(5, Math.max(1, Number(state.feedbackRating || 5)));
    document.querySelectorAll('.feedback-star-btn').forEach((btn) => {
      const val = Number(btn.getAttribute('data-feedback-star') || 0);
      const isFilled = val <= rating;
      btn.classList.toggle('text-[#E86A17]', isFilled);
      btn.classList.toggle('text-[#2F3642]', !isFilled);
      btn.setAttribute('aria-pressed', String(val === rating));
    });
    const label = document.getElementById('feedback-rating-label');
    if (label) {
      label.textContent = `${rating} / 5`;
    }
  }

  function bindFeedbackEvents() {
    document.querySelectorAll('.feedback-star-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const star = Number(btn.getAttribute('data-feedback-star') || 5);
        state.feedbackRating = Math.min(5, Math.max(1, star));
        updateFeedbackStarsUI();
      });
    });

    const form = document.getElementById('customer-feedback-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        handleSubmitFeedback();
      });
    }

    updateFeedbackStarsUI();
  }

  function formatFeedbackDate(dateVal) {
    try {
      return new Date(dateVal).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch (_) {
      return '';
    }
  }

  function renderFeedbackStarsHtml(rating) {
    const cleanRating = Math.min(5, Math.max(1, Number(rating || 5)));
    let stars = '';
    for (let i = 1; i <= 5; i += 1) {
      const colorCls = i <= cleanRating ? 'text-[#E86A17]' : 'text-[#2F3642]';
      stars += `<svg class="w-4 h-4 fill-current ${colorCls}" viewBox="0 0 20 20" aria-hidden="true"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.957a1 1 0 00.95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.368 2.448a1 1 0 00-.364 1.118l1.287 3.957c.3.921-.755 1.688-1.54 1.118l-3.368-2.448a1 1 0 00-1.176 0l-3.368 2.448c-.784.57-1.838-.197-1.539-1.118l1.287-3.957a1 1 0 00-.364-1.118L2.098 9.384c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 00.95-.69l1.286-3.957z" /></svg>`;
    }
    return stars;
  }

  function renderCustomerFeedback() {
    const grid = document.getElementById('testimonials-grid');
    if (!grid) return;

    grid.querySelectorAll('[data-dynamic-feedback="true"]').forEach((el) => el.remove());

    const firstStatic = grid.querySelector('[data-static-review="true"]');
    const items = Array.isArray(state.customerFeedbacks) ? state.customerFeedbacks : [];

    items.forEach((fb) => {
      const card = document.createElement('article');
      card.setAttribute('data-dynamic-feedback', 'true');
      card.className = 'industrial-card rounded-2xl p-6 flex flex-col justify-between gap-4 border-[#E86A17]/30';

      const isCafe = String(fb.visitType || '').toLowerCase().includes('cafe');
      const badgeCls = isCafe
        ? 'bg-[#1F242D] border border-[#D4A373]/30 text-[#D4A373]'
        : 'bg-[#1F242D] border border-[#2F3642] text-[#E86A17]';

      const dateLabel = formatFeedbackDate(fb.createdAt);

      card.innerHTML = `
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1" aria-label="${fb.rating} out of 5 stars">
              ${renderFeedbackStarsHtml(fb.rating)}
            </div>
            <span class="text-[11px] text-[#9CA3AF] tabular-nums">${escapeHtml(dateLabel)}</span>
          </div>
          <p class="text-xs sm:text-sm text-[#9CA3AF] leading-relaxed">
            &ldquo;${escapeHtml(fb.comment)}&rdquo;
          </p>
        </div>
        <div class="pt-3 border-t border-[#262B34] flex items-center justify-between gap-2 text-xs">
          <div>
            <p class="font-bold text-[#F4F5F7]">${escapeHtml(fb.customerName)}</p>
            <p class="text-[#9CA3AF]">Customer Feedback</p>
          </div>
          <span class="px-2.5 py-1 rounded-md font-semibold ${badgeCls}">${escapeHtml(fb.visitType)}</span>
        </div>
      `;

      if (firstStatic) {
        grid.insertBefore(card, firstStatic);
      } else {
        grid.appendChild(card);
      }
    });
  }

  async function loadCustomerFeedback() {
    if (typeof DataLayer.fetchCustomerFeedback !== 'function') return;
    const { reviews } = await DataLayer.fetchCustomerFeedback();
    state.customerFeedbacks = Array.isArray(reviews) ? reviews : [];
    renderCustomerFeedback();
  }

  async function handleSubmitFeedback() {
    const nameEl = document.getElementById('feedback-name-input');
    const visitEl = document.getElementById('feedback-visit-type');
    const commentEl = document.getElementById('feedback-comment-input');
    const submitBtn = document.getElementById('feedback-submit-btn');

    const customerName = (nameEl?.value || '').trim();
    const visitType = (visitEl?.value || 'Car Service').trim();
    const comment = (commentEl?.value || '').trim();
    const rating = Math.min(5, Math.max(1, Number(state.feedbackRating || 5)));

    if (!customerName) {
      setInlineFeedback('feedback-form-feedback', 'Please enter your name before submitting feedback.', 'error');
      nameEl?.focus();
      return;
    }

    if (!comment || comment.length < 4) {
      setInlineFeedback('feedback-form-feedback', 'Please write a short feedback comment before submitting.', 'error');
      commentEl?.focus();
      return;
    }

    setInlineFeedback('feedback-form-feedback', '', '');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting...';
    }

    try {
      const { record, source } = await DataLayer.saveCustomerFeedback({
        customerName,
        visitType,
        rating,
        comment
      });

      if (record) {
        state.customerFeedbacks = [
          record,
          ...state.customerFeedbacks.filter((item) => item.id !== record.id)
        ];
        renderCustomerFeedback();
      }

      if (commentEl) commentEl.value = '';
      if (nameEl) {
        nameEl.value =
          state.customerSession && state.customerSession.name ? state.customerSession.name : '';
      }
      state.feedbackRating = 5;
      updateFeedbackStarsUI();

      const confirmMsg = `Thank you, ${customerName}! Your ${rating}-star feedback has been submitted${source === 'Supabase' ? ' and saved' : ''}.`;
      setInlineFeedback('feedback-form-feedback', confirmMsg, 'success');
      showToast('Thank you! Your feedback has been posted to REVLINE reviews.', 'success');
    } catch (err) {
      setInlineFeedback(
        'feedback-form-feedback',
        err.message || 'Unable to submit feedback right now.',
        'error'
      );
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Feedback';
      }
    }
  }

  // Boot application
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
