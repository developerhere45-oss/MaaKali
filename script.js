const products = [
  {
    id: "thekua-combo",
    name: "Combo of Thekua & Achar",
    category: "combo",
    description: "A festive combo with crisp thekua and bold achar for family snacking.",
    price: 299,
    weight: "Combo Pack",
    rating: 4.8,
    tag: "Popular",
    image: "./images/combo.png"
  },
  {
    id: "dhamaka-pack",
    name: "Dhamaka Pack",
    category: "combo",
    description: "A fuller celebration pack with sweet, spicy, and crunchy favorites together.",
    price: 449,
    weight: "Dhamaka Pack",
    rating: 4.7,
    tag: "Fresh",
    image: "./images/Dhamaka.png"
  },
  {
    id: "millet-thekua",
    name: "Millet Thekua",
    category: "thekua",
    description: "A wholesome millet-based thekua with lighter sweetness and classic crunch.",
    price: 349,
    weight: "380g Pack",
    rating: 4.6,
    tag: "Healthy",
    image: "./images/thekua.png"
  },
  {
    id: "mango-achar",
    name: "Grandma Mango Achar",
    category: "achar",
    description: "Traditional mango achar in mustard oil with rich masala and homemade taste.",
    price: 379,
    weight: "350g Jar",
    rating: 4.9,
    tag: "Best Seller",
    image: "./images/mango.png"
  },
  {
    id: "chalta-achar",
    name: "Chalta Achar",
    category: "achar",
    description: "Tangy chalta achar balanced with spice for everyday meals.",
    price: 359,
    weight: "320g Jar",
    rating: 4.5,
    tag: "Chef Pick",
    image: "./images/chal.png"
  },
  {
    id: "baroi-achar",
    name: "Baroi Achar",
    category: "achar",
    description: "A bold, punchy baroi achar made for authentic desi flavor lovers.",
    price: 399,
    weight: "300g Jar",
    rating: 4.7,
    tag: "Classic",
    image: "./images/baroiac.png"
  },
  {
    id: "baroi-chutney",
    name: "Baroi Chutney",
    category: "achar",
    description: "Sweet and tangy baroi chutney made for quick snacks and meals.",
    price: 199,
    weight: "150g Pack",
    rating: 4.8,
    tag: "Swaad",
    image: "./images/baroichutney.png"
  },
  {
    id: "jalpayi-achar",
    name: "Jalpayi Achar",
    category: "achar",
    description: "A sharp and homestyle jalpayi achar with deep Bengali-style flavor.",
    price: 199,
    weight: "200g Jar",
    rating: 4.9,
    tag: "Khata",
    image: "./images/jal.png"
  }
];

const FREE_SHIPPING_THRESHOLD = 999;
const SHIPPING_FEE = 79;
const CART_KEY = "maaKaliCart";
const ORDER_HISTORY_KEY = "maaKaliOrders";
const LATEST_ORDER_KEY = "maaKaliLatestOrder";
const API_BASE = resolveApiBase();

const storage = createSafeStorage();

let activeFilter = "all";
let cart = loadCart();
let toastTimerId = null;
let heroTimerId = null;
let heroSliderTimerId = null;
let homeProductGrid = null;
let homeProductCardTemplate = null;
let selectedPaymentMethod = "";
let upiIntentOpened = false;

init();

function init() {
  setupHomePage();
  setupCartPage();
  setupCheckoutPage();
  setupOrderHistoryPage();
  setupThankYouPage();
  setupHeroSlider();
  setupHeroHeadlineAnimation();
  setupImageFallbacks();
  syncUi();
}

function setupHomePage() {
  homeProductGrid = document.getElementById("productGrid");
  homeProductCardTemplate = document.getElementById("productCardTemplate");

  if (!homeProductGrid || !homeProductCardTemplate) {
    return;
  }

  const filterButtons = document.querySelectorAll(".chip[data-filter]");
  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter || "all";
      filterButtons.forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      renderHomeProducts();
    });
  });

  renderHomeProducts();
}

function setupCartPage() {
  const cartItems = document.getElementById("cartItems");
  if (!cartItems) {
    return;
  }

  const clearCartBtn = document.getElementById("clearCartBtn");
  const goCheckoutBtn = document.getElementById("goCheckoutBtn");

  if (clearCartBtn) {
    clearCartBtn.addEventListener("click", () => {
      cart = [];
      persistCart();
      syncUi();
    });
  }

  if (goCheckoutBtn) {
    goCheckoutBtn.addEventListener("click", (event) => {
      if (cart.length === 0) {
        event.preventDefault();
      }
    });
  }
}

function setupCheckoutPage() {
  const checkoutForm = document.getElementById("checkoutForm");
  const checkoutMessage = document.getElementById("checkoutMessage");
  const phoneInput = document.getElementById("phone");
  const pincodeInput = document.getElementById("pincode");
  const cityInput = document.getElementById("city");
  const stateInput = document.getElementById("state");
  const postOfficeInput = document.getElementById("postOffice");
  const addressInput = document.getElementById("address");
  const pincodeStatus = document.getElementById("pincodeStatus");
  const paymentInput = document.getElementById("payment");
  const paymentHint = document.getElementById("paymentHint");
  const paymentOptions = document.querySelectorAll(".payment-option[data-payment]");
  const upiPanel = document.getElementById("upiPanel");
  const codPanel = document.getElementById("codPanel");
  const payUpiBtn = document.getElementById("payUpiBtn");
  const submitButton = document.getElementById("checkoutSubmitBtn") || (checkoutForm ? checkoutForm.querySelector('button[type="submit"]') : null);

  if (!checkoutForm || !checkoutMessage) {
    return;
  }

  enforceNumericInput(phoneInput, 10);
  enforceNumericInput(pincodeInput, 6);

  if (addressInput) {
    addressInput.dataset.autofilled = "false";
    addressInput.addEventListener("input", () => {
      if (addressInput.value.trim()) {
        addressInput.dataset.autofilled = "false";
      }
    });
  }

  if (paymentInput && paymentHint && paymentOptions.length > 0) {
    paymentOptions.forEach((option) => {
      option.addEventListener("click", () => {
        selectedPaymentMethod = option.dataset.payment || "";
        paymentInput.value = selectedPaymentMethod;
        upiIntentOpened = false;

        paymentOptions.forEach((item) => {
          item.classList.toggle("is-active", item === option);
          item.setAttribute("aria-checked", item === option ? "true" : "false");
        });

        if (upiPanel) {
          upiPanel.hidden = selectedPaymentMethod !== "UPI";
        }
        if (codPanel) {
          codPanel.hidden = selectedPaymentMethod !== "Cash on Delivery";
        }

        paymentHint.textContent = selectedPaymentMethod === "UPI"
          ? "Open your UPI app, complete payment, then place the order."
          : "Cash on Delivery selected. You can place the order now.";
      });
    });
  }

  if (payUpiBtn && paymentHint) {
    payUpiBtn.addEventListener("click", () => {
      const totals = getTotals();
      const upiUrl = createUpiIntentUrl(totals.total);
      upiIntentOpened = true;
      paymentHint.textContent = "UPI app opened. Complete payment and come back to place your order.";
      window.location.href = upiUrl;
    });
  }

  let lookupTimerId = null;
  let activeLookupController = null;
  let lastFetchedPin = "";

  if (pincodeInput && pincodeStatus) {
    setPincodeStatus(pincodeStatus, "info", "Enter a 6-digit pincode for automatic address.");

    pincodeInput.addEventListener("input", () => {
      const pin = pincodeInput.value.trim();
      if (lookupTimerId) {
        clearTimeout(lookupTimerId);
      }

      if (pin.length < 6) {
        setPincodeStatus(pincodeStatus, "info", "Enter a 6-digit pincode for automatic address.");
        if (activeLookupController) {
          activeLookupController.abort();
        }
        if (postOfficeInput) {
          postOfficeInput.value = "";
        }
        return;
      }

      if (pin === lastFetchedPin) {
        return;
      }

      lookupTimerId = window.setTimeout(async () => {
        if (activeLookupController) {
          activeLookupController.abort();
        }

        activeLookupController = typeof AbortController === "function" ? new AbortController() : null;
        setPincodeStatus(pincodeStatus, "info", "Fetching address from pincode...");

        const location = await fetchLocationByPincode(pin, activeLookupController ? activeLookupController.signal : null);
        if (!location) {
          setPincodeStatus(pincodeStatus, "error", "Could not find address for this pincode. Please enter manually.");
          return;
        }

        lastFetchedPin = pin;
        if (cityInput) {
          cityInput.value = location.city;
        }
        if (stateInput) {
          stateInput.value = location.state;
        }
        if (postOfficeInput) {
          postOfficeInput.value = location.postOffice;
        }
        if (addressInput && (!addressInput.value.trim() || addressInput.dataset.autofilled === "true")) {
          addressInput.value = location.addressLine;
          addressInput.dataset.autofilled = "true";
        }

        setPincodeStatus(pincodeStatus, "success", `Address found: ${location.city}, ${location.state}`);
      }, 250);
    });
  }

  checkoutForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (cart.length === 0) {
      setCheckoutMessage(checkoutMessage, "Your cart is empty. Please add items before checkout.", false);
      return;
    }

    if (phoneInput && phoneInput.value.trim().length !== 10) {
      setCheckoutMessage(checkoutMessage, "Phone number must be exactly 10 digits.", false);
      phoneInput.focus();
      return;
    }

    if (pincodeInput && pincodeInput.value.trim().length !== 6) {
      setCheckoutMessage(checkoutMessage, "Pincode must be exactly 6 digits.", false);
      pincodeInput.focus();
      return;
    }

    if (!checkoutForm.checkValidity()) {
      setCheckoutMessage(checkoutMessage, "Please fill all required fields with valid details.", false);
      checkoutForm.reportValidity();
      return;
    }

    if (!paymentInput || !paymentInput.value) {
      setCheckoutMessage(checkoutMessage, "Please choose a payment method before placing the order.", false);
      return;
    }

    if (paymentInput.value === "UPI" && !upiIntentOpened) {
      setCheckoutMessage(checkoutMessage, "Please tap the UPI payment button first, then place your order.", false);
      return;
    }

    const orderPayload = createOrderPayload(checkoutForm);

    setSubmittingState(submitButton, true);
    setCheckoutMessage(checkoutMessage, "Placing your order...", true);

    try {
      const result = await submitOrder(orderPayload);
      const orderRecord = result && result.order ? result.order : null;

      if (!orderRecord) {
        throw new Error("Order response was incomplete. Please try again.");
      }

      saveOrderRecord(orderRecord);

      const successMessage = result.notification && result.notification.enabled
        ? `Order ${orderRecord.id} placed and sent to WhatsApp. Redirecting...`
        : `Order ${orderRecord.id} placed successfully. Redirecting...`;

      setCheckoutMessage(checkoutMessage, successMessage, true);
      checkoutForm.reset();

      if (pincodeStatus) {
        setPincodeStatus(pincodeStatus, "info", "Enter a 6-digit pincode for automatic address.");
      }
      if (addressInput) {
        addressInput.dataset.autofilled = "false";
      }
      if (paymentHint) {
        paymentHint.textContent = "Choose a payment option to continue.";
      }
      if (upiPanel) {
        upiPanel.hidden = true;
      }
      if (codPanel) {
        codPanel.hidden = true;
      }
      selectedPaymentMethod = "";
      upiIntentOpened = false;
      paymentOptions.forEach((item) => {
        item.classList.remove("is-active");
        item.setAttribute("aria-checked", "false");
      });

      cart = [];
      persistCart();
      syncUi();

      window.setTimeout(() => {
        window.location.href = `./thank-you.html?order=${encodeURIComponent(orderRecord.id)}`;
      }, 450);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not place order right now.";
      setCheckoutMessage(checkoutMessage, message, false);
    } finally {
      setSubmittingState(submitButton, false);
    }
  });
}

function setupOrderHistoryPage() {
  if (!document.getElementById("orderHistoryList")) {
    return;
  }

  renderOrderHistoryPage();
  syncOrdersFromBackend();
}

function setupThankYouPage() {
  const orderIdElement = document.getElementById("thankOrderId");
  const statusElement = document.getElementById("thankStatus");
  const countdownElement = document.getElementById("thankCountdown");

  if (!orderIdElement || !statusElement || !countdownElement) {
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const orderId = params.get("order") || storage.getItem(LATEST_ORDER_KEY) || "MK000000";
  const orderRecord = loadOrders().find((order) => order.id === orderId);

  orderIdElement.textContent = orderId;

  if (orderRecord) {
    const statusMeta = getOrderStatusMeta(orderRecord);
    statusElement.textContent = `${statusMeta.label}. We will keep updating your order progress.`;
  } else {
    statusElement.textContent = "Your order has been captured successfully.";
  }

  let countdown = 5;
  countdownElement.textContent = String(countdown);

  const intervalId = window.setInterval(() => {
    countdown -= 1;
    countdownElement.textContent = String(Math.max(0, countdown));
    if (countdown <= 0) {
      window.clearInterval(intervalId);
    }
  }, 1000);

  window.setTimeout(() => {
    window.location.href = "./index.html";
  }, 5000);
}

function setupHeroHeadlineAnimation() {
  const headline = document.getElementById("heroHeadline");
  if (!headline) {
    return;
  }

  const fullText = headline.dataset.text || headline.textContent || "";
  if (!fullText) {
    return;
  }

  let typingIndex = 0;
  let wipeIndex = 0;
  let mode = "typing";
  let holdCount = 0;

  window.clearTimeout(heroTimerId);
  headline.textContent = "";

  const tick = () => {
    if (mode === "typing") {
      typingIndex += 1;
      headline.textContent = fullText.slice(0, typingIndex);

      if (typingIndex >= fullText.length) {
        mode = "hold";
        holdCount = 18;
      }

      heroTimerId = window.setTimeout(tick, 145);
      return;
    }

    if (mode === "hold") {
      holdCount -= 1;
      if (holdCount <= 0) {
        mode = "wiping";
        wipeIndex = 0;
      }
      heroTimerId = window.setTimeout(tick, 120);
      return;
    }

    wipeIndex += 1;
    headline.textContent = fullText.slice(wipeIndex);

    if (wipeIndex >= fullText.length) {
      mode = "typing";
      typingIndex = 0;
      wipeIndex = 0;
      headline.textContent = "";
      heroTimerId = window.setTimeout(tick, 320);
      return;
    }

    heroTimerId = window.setTimeout(tick, 95);
  };

  tick();
}

function setupHeroSlider() {
  const slider = document.getElementById("heroSlider");
  if (!slider) {
    return;
  }

  if (slider.dataset.sliderMode === "css-auto") {
    return;
  }

  const slides = Array.from(slider.querySelectorAll(".hero-bg-slide"));
  const dots = Array.from(slider.querySelectorAll(".hero-dot"));

  if (slides.length === 0) {
    return;
  }

  let activeIndex = Math.max(0, slides.findIndex((slide) => slide.classList.contains("is-active")));

  const applySlide = (index) => {
    activeIndex = (index + slides.length) % slides.length;

    slides.forEach((slide, slideIndex) => {
      slide.classList.toggle("is-active", slideIndex === activeIndex);
      slide.setAttribute("aria-hidden", slideIndex === activeIndex ? "false" : "true");
    });

    dots.forEach((dot, dotIndex) => {
      dot.classList.toggle("is-active", dotIndex === activeIndex);
      dot.setAttribute("aria-pressed", dotIndex === activeIndex ? "true" : "false");
    });
  };

  const resetAutoPlay = () => {
    window.clearInterval(heroSliderTimerId);
    heroSliderTimerId = window.setInterval(() => {
      applySlide(activeIndex + 1);
    }, 5600);
  };

  dots.forEach((dot) => {
    dot.addEventListener("click", () => {
      const nextIndex = Number(dot.dataset.slideTarget || 0);
      applySlide(nextIndex);
      resetAutoPlay();
    });
  });

  slider.addEventListener("mouseenter", () => {
    window.clearInterval(heroSliderTimerId);
  });

  slider.addEventListener("mouseleave", () => {
    resetAutoPlay();
  });

  applySlide(activeIndex);
  resetAutoPlay();
}

function setupImageFallbacks() {
  const logoImage = document.querySelector(".brand-icon img");
  if (logoImage) {
    const logoSrc = logoImage.getAttribute("data-logo-src");
    if (logoSrc) {
      logoImage.addEventListener("load", () => {
        logoImage.hidden = false;
      }, { once: true });

      logoImage.addEventListener("error", () => {
        logoImage.hidden = true;
        logoImage.removeAttribute("src");
      }, { once: true });

      logoImage.setAttribute("src", logoSrc);
    } else {
      logoImage.style.display = "none";
    }
  }

  const heroImages = document.querySelectorAll(".product-fly img");
  heroImages.forEach((image) => {
    image.addEventListener("error", () => {
      const card = image.closest(".product-fly-card");
      if (card) {
        card.classList.add("image-missing");
      }
    }, { once: true });
  });

  const bannerImages = document.querySelectorAll(".hero-slide-visual img");
  const heroBackgroundImages = document.querySelectorAll(".hero-scene-media img");
  bannerImages.forEach((image) => {
    image.addEventListener("error", () => {
      const visualCard = image.closest(".hero-visual-scene");
      if (visualCard) {
        visualCard.classList.add("image-missing");
      }
    }, { once: true });
  });

  heroBackgroundImages.forEach((image) => {
    image.addEventListener("error", () => {
      const visualCard = image.closest(".hero-scene-media");
      if (visualCard) {
        visualCard.classList.add("image-missing");
      }
    }, { once: true });
  });
}

function renderHomeProducts() {
  if (!homeProductGrid || !homeProductCardTemplate) {
    return;
  }

  homeProductGrid.innerHTML = "";

  const visibleProducts = products.filter((product) => {
    return activeFilter === "all" ? true : product.category === activeFilter;
  });

  visibleProducts.forEach((product, index) => {
    const card = homeProductCardTemplate.content.firstElementChild.cloneNode(true);
    const art = card.querySelector(".product-art");
    const category = card.querySelector(".category");
    const cardTag = card.querySelector(".card-tag");
    const title = card.querySelector("h3");
    const description = card.querySelector(".desc");
    const weight = card.querySelector(".meta-weight");
    const rating = card.querySelector(".meta-rating");
    const price = card.querySelector(".price");
    const addButton = card.querySelector(".add-btn");
    const minusButton = card.querySelector(".minus-btn");
    const plusButton = card.querySelector(".plus-btn");
    const qtyValue = card.querySelector(".qty-value");
    const quantity = getQuantityForProduct(product.id);

    art.innerHTML = `<img src="${product.image}" alt="${escapeHtml(product.name)}">`;
    category.textContent = product.category.toUpperCase();
    cardTag.textContent = product.tag;
    title.textContent = product.name;
    description.textContent = product.description;
    weight.textContent = product.weight;
    rating.textContent = `Rating ${product.rating.toFixed(1)}`;
    price.textContent = formatCurrency(product.price);
    qtyValue.textContent = String(quantity);
    minusButton.disabled = quantity === 0;
    card.style.animationDelay = `${index * 70}ms`;
    art.style.filter = artFilterByCategory(product.category);
    art.style.setProperty("--card-glow", cardGlowByCategory(product.category));

    addButton.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      animateProductToCart(art, () => {
        addToCart(product.id, 1);
        showCartToast(`${product.name} added to cart`);
      });
    });

    plusButton.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      addToCart(product.id, 1);
    });

    minusButton.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      updateQuantity(product.id, -1);
    });

    attachCardMotion(card);
    homeProductGrid.append(card);
  });
}

function renderCartPage() {
  const cartItems = document.getElementById("cartItems");
  if (!cartItems) {
    return;
  }

  cartItems.innerHTML = "";

  if (cart.length === 0) {
    cartItems.innerHTML = `<li class="empty-state">Your cart is empty. Add products to start checkout.</li>`;
  } else {
    cart.forEach((entry) => {
      const product = findProduct(entry.id);
      if (!product) {
        return;
      }

      const item = document.createElement("li");
      item.className = "cart-item commerce-cart-item";
      item.innerHTML = `
        <div class="commerce-cart-product">
          <div class="commerce-cart-thumb">
            <img src="${product.image}" alt="${escapeHtml(product.name)}">
          </div>
          <div class="commerce-cart-copy">
            <h4>${escapeHtml(product.name)}</h4>
            <p>${escapeHtml(product.description)}</p>
            <span class="commerce-cart-tag">${escapeHtml(product.weight)}</span>
          </div>
        </div>
        <div class="commerce-cart-price">${formatCurrency(product.price)}</div>
        <div class="commerce-cart-qty">
          <div class="qty-controls commerce-qty-controls">
            <button type="button" data-action="minus" aria-label="Decrease quantity">-</button>
            <span>${entry.qty}</span>
            <button type="button" data-action="plus" aria-label="Increase quantity">+</button>
          </div>
          <button type="button" class="remove-btn commerce-remove-btn">Remove</button>
        </div>
        <div class="commerce-cart-total">${formatCurrency(product.price * entry.qty)}</div>
      `;

      const minusBtn = item.querySelector('[data-action="minus"]');
      const plusBtn = item.querySelector('[data-action="plus"]');
      const removeBtn = item.querySelector(".remove-btn");

      minusBtn.addEventListener("click", () => updateQuantity(product.id, -1));
      plusBtn.addEventListener("click", () => addToCart(product.id, 1));
      removeBtn.addEventListener("click", () => removeFromCart(product.id));

      cartItems.append(item);
    });
  }

  const totals = getTotals();
  setText("cartSubtotal", formatCurrency(totals.subtotal));
  setText("cartShipping", formatCurrency(totals.shipping));
  setText("cartTotal", formatCurrency(totals.total));
  setText("cartItemsCount", String(getItemCount()));
  setText("cartSummaryCount", String(getItemCount()));
  updateShippingProgressUi("cart", totals.subtotal);

  const goCheckoutBtn = document.getElementById("goCheckoutBtn");
  if (goCheckoutBtn) {
    goCheckoutBtn.classList.toggle("disabled-link", cart.length === 0);
  }
}

function renderCheckoutSummary() {
  const summaryItems = document.getElementById("summaryItems");
  if (!summaryItems) {
    return;
  }

  summaryItems.innerHTML = "";

  if (cart.length === 0) {
    summaryItems.innerHTML = `<li><span>No items selected</span><strong>${formatCurrency(0)}</strong></li>`;
  } else {
    cart.forEach((entry) => {
      const product = findProduct(entry.id);
      if (!product) {
        return;
      }

      const row = document.createElement("li");
      row.innerHTML = `<span>${escapeHtml(product.name)} x ${entry.qty}</span><strong>${formatCurrency(product.price * entry.qty)}</strong>`;
      summaryItems.append(row);
    });
  }

  const totals = getTotals();
  setText("summarySubtotal", formatCurrency(totals.subtotal));
  setText("summaryShipping", formatCurrency(totals.shipping));
  setText("summaryTotal", formatCurrency(totals.total));
  updateShippingProgressUi("checkout", totals.subtotal);
}

function renderOrderHistoryPage() {
  const historyList = document.getElementById("orderHistoryList");
  if (!historyList) {
    return;
  }

  const orders = loadOrders();
  if (orders.length === 0) {
    historyList.innerHTML = `<article class="panel-card"><p class="empty-state">No previous orders yet. Place your first order to start tracking.</p></article>`;
    return;
  }

  historyList.innerHTML = orders.map((order) => {
    const statusMeta = getOrderStatusMeta(order);
    const progressPercent = `${Math.round((statusMeta.step / 5) * 100)}%`;
    const totalItems = order.items.reduce((sum, item) => sum + item.qty, 0);
    const itemsMarkup = order.items.map((item) => {
      return `<li><span>${escapeHtml(item.name)} x ${item.qty}</span><strong>${formatCurrency(item.lineTotal)}</strong></li>`;
    }).join("");

    return `
      <article class="order-card glow-card">
        <div class="order-top">
          <div>
            <h3>${escapeHtml(order.id)}</h3>
            <p>Placed on ${escapeHtml(formatDateTime(order.createdAt))}</p>
          </div>
          <span class="order-status-pill">${escapeHtml(statusMeta.label)}</span>
        </div>
        <div class="order-progress">
          <span class="order-progress-fill" style="width:${progressPercent};"></span>
        </div>
        <div class="order-meta-row">
          <span>${totalItems} items</span>
          <strong>${formatCurrency(order.totals.total)}</strong>
        </div>
        <ul class="order-items-list">${itemsMarkup}</ul>
        <div class="order-foot">
          <span>Payment: ${escapeHtml(order.payment)}</span>
          <span>Shipping to ${escapeHtml(order.city)}, ${escapeHtml(order.state)}</span>
        </div>
      </article>
    `;
  }).join("");
}

function syncUi() {
  updateCartCountBadges();
  renderHomeProducts();
  renderCartPage();
  renderCheckoutSummary();
  renderOrderHistoryPage();
}

function addToCart(productId, amount) {
  const quantityToAdd = typeof amount === "number" && amount > 0 ? amount : 1;
  const existing = cart.find((item) => item.id === productId);

  if (existing) {
    existing.qty += quantityToAdd;
  } else {
    cart.push({ id: productId, qty: quantityToAdd });
  }

  persistCart();
  syncUi();
}

function updateQuantity(productId, delta) {
  const item = cart.find((entry) => entry.id === productId);
  if (!item) {
    return;
  }

  item.qty += delta;
  if (item.qty <= 0) {
    cart = cart.filter((entry) => entry.id !== productId);
  }

  persistCart();
  syncUi();
}

function removeFromCart(productId) {
  cart = cart.filter((item) => item.id !== productId);
  persistCart();
  syncUi();
}

function updateCartCountBadges() {
  const count = String(getItemCount());
  const badges = document.querySelectorAll("[data-cart-count]");
  badges.forEach((badge) => {
    badge.textContent = count;
  });
}

function getItemCount() {
  return cart.reduce((total, item) => total + item.qty, 0);
}

function getTotals() {
  const subtotal = cart.reduce((total, entry) => {
    const product = findProduct(entry.id);
    return product ? total + product.price * entry.qty : total;
  }, 0);

  const shipping = subtotal > 0 && subtotal < FREE_SHIPPING_THRESHOLD ? SHIPPING_FEE : 0;
  return {
    subtotal,
    shipping,
    total: subtotal + shipping
  };
}

function updateShippingProgressUi(prefix, subtotal) {
  const fill = document.getElementById(`${prefix}ProgressFill`);
  const message = document.getElementById(`${prefix}ProgressMessage`);
  const target = document.getElementById(`${prefix}ProgressTarget`);

  if (!fill || !message || !target) {
    return;
  }

  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const ratio = FREE_SHIPPING_THRESHOLD === 0 ? 100 : Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  fill.style.width = `${ratio}%`;

  if (subtotal <= 0) {
    message.textContent = `You are ₹${FREE_SHIPPING_THRESHOLD} away from FREE shipping!`;
    target.textContent = `Free shipping above ₹${FREE_SHIPPING_THRESHOLD}`;
    return;
  }

  if (remaining > 0) {
    message.textContent = `You are ₹${remaining} away from FREE shipping!`;
    target.textContent = `Add more to unlock free delivery`;
    return;
  }

  message.textContent = "You unlocked FREE shipping!";
  target.textContent = "Your order qualifies for free delivery";
}

function createOrderPayload(formElement) {
  const formData = new FormData(formElement);
  const items = cart.map((entry) => {
    const product = findProduct(entry.id);
    if (!product) {
      return null;
    }

    return {
      id: product.id,
      name: product.name,
      qty: entry.qty,
      unitPrice: product.price,
      lineTotal: product.price * entry.qty
    };
  }).filter(Boolean);

  return {
    name: String(formData.get("name") || ""),
    phone: String(formData.get("phone") || ""),
    email: String(formData.get("email") || ""),
    pincode: String(formData.get("pincode") || ""),
    postOffice: String(formData.get("postOffice") || ""),
    city: String(formData.get("city") || ""),
    state: String(formData.get("state") || ""),
    address: String(formData.get("address") || ""),
    payment: String(formData.get("payment") || "Unknown"),
    items
  };
}

function findProduct(productId) {
  return products.find((product) => product.id === productId) || null;
}

function getQuantityForProduct(productId) {
  const item = cart.find((entry) => entry.id === productId);
  return item ? item.qty : 0;
}

function loadCart() {
  try {
    const raw = storage.getItem(CART_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((item) => {
      const validId = typeof item.id === "string";
      const validQty = typeof item.qty === "number" && Number.isFinite(item.qty) && item.qty > 0;
      return validId && validQty;
    });
  } catch (error) {
    return [];
  }
}

function persistCart() {
  storage.setItem(CART_KEY, JSON.stringify(cart));
}

function loadOrders() {
  try {
    const raw = storage.getItem(ORDER_HISTORY_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function saveOrderRecord(order) {
  const previousOrders = loadOrders();
  const nextOrders = [order].concat(previousOrders).slice(0, 50);
  storage.setItem(ORDER_HISTORY_KEY, JSON.stringify(nextOrders));
  storage.setItem(LATEST_ORDER_KEY, order.id);
}

function getOrderStatusMeta(orderOrCreatedAt) {
  const explicitStatus = orderOrCreatedAt && typeof orderOrCreatedAt === "object"
    ? String(orderOrCreatedAt.status || "")
    : "";

  if (explicitStatus) {
    if (explicitStatus === "Order Confirmed") {
      return { step: 1, label: explicitStatus };
    }
    if (explicitStatus === "Preparing") {
      return { step: 2, label: explicitStatus };
    }
    if (explicitStatus === "Packed") {
      return { step: 3, label: explicitStatus };
    }
    if (explicitStatus === "Shipped") {
      return { step: 4, label: explicitStatus };
    }
    if (explicitStatus === "Cancelled") {
      return { step: 1, label: explicitStatus };
    }
    return { step: 5, label: explicitStatus };
  }

  const createdAt = orderOrCreatedAt && typeof orderOrCreatedAt === "object"
    ? orderOrCreatedAt.createdAt
    : orderOrCreatedAt;
  const createdTime = new Date(createdAt).getTime();
  const elapsed = Math.max(0, Date.now() - createdTime);
  const minute = 60 * 1000;

  if (elapsed < minute) {
    return { step: 1, label: "Order Confirmed" };
  }
  if (elapsed < 2 * minute) {
    return { step: 2, label: "Preparing" };
  }
  if (elapsed < 4 * minute) {
    return { step: 3, label: "Packed" };
  }
  if (elapsed < 6 * minute) {
    return { step: 4, label: "Shipped" };
  }
  return { step: 5, label: "Delivered" };
}

function formatDateTime(isoDate) {
  try {
    return new Date(isoDate).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch (error) {
    return isoDate;
  }
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(value);
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) {
    element.textContent = value;
  }
}

function setCheckoutMessage(element, message, success) {
  if (!element) {
    return;
  }

  element.textContent = message;
  element.style.color = success ? "#1f7a4a" : "#c46f00";
}

function setSubmittingState(button, isSubmitting) {
  if (!button) {
    return;
  }

  button.disabled = isSubmitting;
  button.textContent = isSubmitting ? "Placing Order..." : "Place Order";
}

function showCartToast(message) {
  const toast = document.getElementById("cartToast");
  if (!toast) {
    return;
  }

  toast.textContent = message;
  toast.hidden = false;

  window.requestAnimationFrame(() => {
    toast.classList.add("show");
  });

  if (toastTimerId) {
    window.clearTimeout(toastTimerId);
  }

  toastTimerId = window.setTimeout(() => {
    toast.classList.remove("show");
    window.setTimeout(() => {
      toast.hidden = true;
    }, 180);
  }, 1500);
}

function animateProductToCart(sourceElement, onComplete) {
  const cartButton = document.querySelector(".cart-btn");
  const sourceImage = sourceElement ? sourceElement.querySelector("img") : null;

  if (!cartButton || !sourceImage) {
    onComplete();
    return;
  }

  const sourceRect = sourceImage.getBoundingClientRect();
  const targetRect = cartButton.getBoundingClientRect();
  const flyNode = document.createElement("div");
  flyNode.className = "cart-fly-image";
  flyNode.style.left = `${sourceRect.left}px`;
  flyNode.style.top = `${sourceRect.top}px`;
  flyNode.style.width = `${sourceRect.width}px`;
  flyNode.style.height = `${sourceRect.height}px`;
  flyNode.innerHTML = `<img src="${sourceImage.currentSrc || sourceImage.src}" alt="">`;
  document.body.append(flyNode);

  onComplete();

  window.requestAnimationFrame(() => {
    flyNode.style.left = `${targetRect.left + targetRect.width / 2 - 20}px`;
    flyNode.style.top = `${targetRect.top + targetRect.height / 2 - 20}px`;
    flyNode.style.width = "40px";
    flyNode.style.height = "40px";
    flyNode.style.opacity = "0.22";
    flyNode.style.transform = "scale(0.44) rotate(12deg)";
  });

  window.setTimeout(() => {
    flyNode.remove();
  }, 760);
}

function attachCardMotion(card) {
  card.addEventListener("mousemove", (event) => {
    const rect = card.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    const rotateY = (x - 0.5) * 10;
    const rotateX = (0.5 - y) * 8;
    card.style.setProperty("--rx", `${rotateX.toFixed(2)}deg`);
    card.style.setProperty("--ry", `${rotateY.toFixed(2)}deg`);
  });

  card.addEventListener("mouseleave", () => {
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "0deg");
  });
}

function artFilterByCategory(category) {
  if (category === "achar") {
    return "hue-rotate(-18deg) saturate(1.05) brightness(0.98)";
  }
  if (category === "combo") {
    return "hue-rotate(10deg) saturate(1.02)";
  }
  return "none";
}

function cardGlowByCategory(category) {
  if (category === "achar") {
    return "rgba(240, 165, 35, 0.42)";
  }
  if (category === "combo") {
    return "rgba(199, 126, 18, 0.38)";
  }
  return "rgba(247, 196, 77, 0.44)";
}

function enforceNumericInput(input, maxLength) {
  if (!input) {
    return;
  }

  input.addEventListener("input", () => {
    input.value = input.value.replace(/\D/g, "").slice(0, maxLength);
  });

  input.addEventListener("paste", (event) => {
    event.preventDefault();
    const clipboardData = event.clipboardData || window.clipboardData;
    const clipboardText = clipboardData && typeof clipboardData.getData === "function" ? clipboardData.getData("text") : "";
    const sanitized = String(clipboardText).replace(/\D/g, "").slice(0, maxLength);
    const nextValue = `${input.value}${sanitized}`.slice(0, maxLength);
    input.value = nextValue;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function fetchLocationByPincode(pincode, signal) {
  if (typeof fetch !== "function") {
    return null;
  }

  try {
    const response = await fetch(`https://api.postalpincode.in/pincode/${pincode}`, signal ? { signal } : undefined);
    if (!response.ok) {
      return null;
    }

    const payload = await response.json();
    if (!Array.isArray(payload) || payload.length === 0) {
      return null;
    }

    const result = payload[0];
    if (result.Status !== "Success" || !Array.isArray(result.PostOffice) || result.PostOffice.length === 0) {
      return null;
    }

    const preferredOffice = result.PostOffice.find((office) => office.DeliveryStatus === "Delivery") || result.PostOffice[0];
    const postOffice = preferredOffice.Name || "";
    const city = preferredOffice.District || preferredOffice.Block || preferredOffice.Division || "";
    const state = preferredOffice.State || "";
    const addressLine = [postOffice, preferredOffice.Block, city, state, pincode].filter(Boolean).join(", ");

    return {
      postOffice,
      city,
      state,
      addressLine
    };
  } catch (error) {
    return null;
  }
}

function setPincodeStatus(element, type, message) {
  if (!element) {
    return;
  }

  element.textContent = message;
  element.classList.remove("status-info", "status-success", "status-error");
  element.classList.add(`status-${type}`);
}

function createUpiIntentUrl(amount) {
  const params = new URLSearchParams({
    pa: "maakalikitchen@upi",
    pn: "Maa Kali",
    am: String(amount),
    cu: "INR",
    tn: "Maa Kali order payment"
  });
  return `upi://pay?${params.toString()}`;
}

async function submitOrder(orderPayload) {
  if (typeof fetch !== "function") {
    throw new Error("This browser cannot submit orders to the backend.");
  }

  let response;

  try {
    response = await fetch(`${API_BASE}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(orderPayload)
    });
  } catch (error) {
    throw new Error("Backend not reachable. Start the server and try again.");
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload || !payload.ok) {
    const message = payload && payload.message ? payload.message : "Could not place order.";
    throw new Error(message);
  }

  return payload;
}

async function syncOrdersFromBackend() {
  if (typeof fetch !== "function") {
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/orders`);
    const payload = await response.json().catch(() => null);

    if (!response.ok || !payload || !payload.ok || !Array.isArray(payload.orders)) {
      return;
    }

    storage.setItem(ORDER_HISTORY_KEY, JSON.stringify(payload.orders));
    renderOrderHistoryPage();
  } catch (error) {
    // Keep local order history as the fallback when backend is unavailable.
  }
}

function createSafeStorage() {
  const memoryStore = {};

  return {
    getItem(key) {
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          return window.localStorage.getItem(key);
        }
      } catch (error) {
        return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : null;
      }

      return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : null;
    },
    setItem(key, value) {
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          window.localStorage.setItem(key, value);
          return;
        }
      } catch (error) {
        memoryStore[key] = String(value);
        return;
      }

      memoryStore[key] = String(value);
    },
    removeItem(key) {
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          window.localStorage.removeItem(key);
          return;
        }
      } catch (error) {
        delete memoryStore[key];
        return;
      }

      delete memoryStore[key];
    }
  };
}

function resolveApiBase() {
  if (typeof window === "undefined" || !window.location) {
    return "http://localhost:3000/api";
  }

  if (window.location.protocol === "file:") {
    return "http://localhost:3000/api";
  }

  return `${window.location.origin}/api`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
