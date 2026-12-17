"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import AppShell from "@/components/AppShell";
import {
  addWalletMoney,
  chatWithSaveAssistant,
  claimPolicy,
  getCachedApiData,
  getCachedUser,
  getCurrentUser,
  getMyPolicies,
  getRegisteredDevices,
  getWalletSummary,
  registerDevice,
} from "@/lib/api";

const POLICY_CATEGORIES = [
  { id: "theft", label: "Theft" },
  { id: "protection", label: "Protection" },
  { id: "warranty", label: "Warranty" },
];

const DEVICE_CATEGORY_GROUPS = [
  {
    group: "Gadgets",
    items: [
      { id: "smartphone", label: "Smartphone" },
      { id: "laptop", label: "Laptop" },
      { id: "tablet", label: "Tablet" },
      { id: "smartwatch", label: "Smartwatch" },
      { id: "earbuds/headphones", label: "Earbuds / Headphones" },
      { id: "camera", label: "Camera" },
      { id: "gaming console", label: "Gaming Console" },
    ],
  },
  {
    group: "Vehicles",
    items: [
      { id: "car", label: "Car" },
      { id: "two_wheeler", label: "Two Wheeler" },
      { id: "e-bike/e-scooter", label: "E-Bike / E-Scooter" },
    ],
  },
  {
    group: "Home Appliances",
    items: [
      { id: "TV", label: "TV" },
      { id: "refrigerator", label: "Refrigerator" },
      { id: "washing machine", label: "Washing Machine" },
      { id: "AC", label: "AC" },
    ],
  },
  {
    group: "Other",
    items: [{ id: "other", label: "Other (Describe)" }],
  },
];

const POLICIES_DATA = [
  {
    id: "theft-smartphone-shield",
    category: "theft",
    categoryLabel: "Theft",
    eligibleCategories: ["smartphone"],
    title: "Smartphone Theft & Burglary Shield",
    subtitle: "Covers snatching, forced theft, and home burglary for smartphones",
    premiumInr: 499,
    premium: "₹499 / year",
    coverageLimit: "Up to ₹85,000",
    rating: "4.6",
    waitingPeriodDays: 15,
    exclusion: "Unattended loss without forced entry or snatching",
    claimProcess: "File an FIR within 24 hours, block IMEI on CEIR, and upload FIR + invoice.",
    highlights: [
      "Covers smartphone theft, snatching, and forced burglary",
      "Fast claim filing with FIR / police report upload",
      "Zero depreciation payout for devices under 6 months",
      "Eligible for InsureSave wallet cashback redemption",
    ],
  },
  {
    id: "theft-laptop-guard",
    category: "theft",
    categoryLabel: "Theft",
    eligibleCategories: ["laptop", "tablet"],
    title: "Laptop & Tablet Anti-Theft Guard",
    subtitle: "Travel and transit theft protection for laptops and tablets",
    premiumInr: 899,
    premium: "₹899 / year",
    coverageLimit: "Up to ₹1,50,000",
    rating: "4.5",
    waitingPeriodDays: 15,
    exclusion: "Loss due to leaving device unattended in public spaces",
    claimProcess: "Submit police FIR, incident details, and purchase invoice via Claim.",
    highlights: [
      "Covers theft during daily commute, travel, and office transit",
      "Includes accessories stolen along with the main device",
      "Dedicated claim support within 48 hours of FIR submission",
      "Use InsureSave wallet rewards toward annual premium",
    ],
  },
  {
    id: "protection-screen-liquid",
    category: "protection",
    categoryLabel: "Protection",
    eligibleCategories: ["smartphone", "tablet"],
    title: "Total Screen & Liquid Damage Protection",
    subtitle: "Accidental drops, cracked screens, and liquid spills covered",
    premiumInr: 599,
    premium: "₹599 / year",
    coverageLimit: "Up to ₹60,000",
    rating: "4.8",
    waitingPeriodDays: 7,
    exclusion: "Pre-existing screen cracks or liquid damage before activation",
    claimProcess: "Open Claim, upload damage photos, and schedule doorstep pickup.",
    highlights: [
      "Accidental drop and cracked screen replacement",
      "Coffee, water, and unexpected liquid spill protection",
      "Cashless repairs at authorized brand service centers",
      "Free doorstep pickup and drop for repairs",
    ],
  },
  {
    id: "protection-all-risk-gadget",
    category: "protection",
    categoryLabel: "Protection",
    eligibleCategories: [
      "smartphone",
      "laptop",
      "tablet",
      "smartwatch",
      "earbuds/headphones",
      "camera",
      "gaming console",
    ],
    title: "All-Risk Physical Gadget Protection",
    subtitle: "Complete physical damage cover for phones, wearables, and audio",
    premiumInr: 749,
    premium: "₹749 / year",
    coverageLimit: "Up to ₹1,00,000",
    rating: "4.7",
    waitingPeriodDays: 7,
    exclusion: "Pre-existing physical damage or cosmetic scratches",
    claimProcess: "Upload incident summary and damage photos for cashless repair.",
    highlights: [
      "Covers impact damage, power surges, and fire hazards",
      "Up to 2 cashless repair claims per policy year",
      "Genuine OEM spare parts guaranteed",
      "Instant digital policy certificate in your account",
    ],
  },
  {
    id: "warranty-extended-12",
    category: "warranty",
    categoryLabel: "Warranty",
    eligibleCategories: [
      "smartphone",
      "laptop",
      "tablet",
      "smartwatch",
      "TV",
      "refrigerator",
      "washing machine",
      "AC",
    ],
    title: "Extended Hardware Warranty (12 Months)",
    subtitle: "Continues manufacturer-grade protection after standard warranty expires",
    premiumInr: 449,
    premium: "₹449 / year",
    coverageLimit: "Up to ₹75,000",
    rating: "4.6",
    waitingPeriodDays: 30,
    exclusion: "Accidental physical drops or liquid spills",
    claimProcess: "Select your active warranty plan and book an authorized technician visit.",
    highlights: [
      "Covers mechanical, motherboard, and electrical failures",
      "12 months extension right after OEM warranty ends",
      "Zero hidden repair deductibles or inspection fees",
      "Pan-India authorized service network",
    ],
  },
  {
    id: "warranty-pro-24",
    category: "warranty",
    categoryLabel: "Warranty",
    eligibleCategories: [
      "smartphone",
      "laptop",
      "tablet",
      "camera",
      "gaming console",
      "TV",
      "AC",
    ],
    title: "Pro Extended Warranty Plus (24 Months)",
    subtitle: "Two full years of hardware, battery, and port failure coverage",
    premiumInr: 799,
    premium: "₹799 / 2 years",
    coverageLimit: "Up to ₹1,40,000",
    rating: "4.7",
    waitingPeriodDays: 30,
    exclusion: "Physical breakage or liquid immersion",
    claimProcess: "Raise a hardware malfunction ticket with invoice and serial verification.",
    highlights: [
      "24-month extended coverage for laptops, phones, and tablets",
      "Includes charging port, speaker, and battery degradation faults",
      "Replacement guarantee if device cannot be repaired",
      "Transferable if you upgrade or gift your device",
    ],
  },
];

const MANUAL_METHODS = [
  { id: "upi", label: "UPI ID" },
  { id: "card", label: "Debit / Credit Card" },
  { id: "netbanking", label: "NetBanking" },
  { id: "paytm", label: "Paytm Auto-Mandate" },
];

const QUESTIONNAIRE_CONFIG = [
  {
    key: "usage",
    question: "1. Where do you mostly use this device?",
    options: [
      { id: "commute", label: "Daily commute / public transit" },
      { id: "home", label: "Mostly home / office" },
      { id: "outdoor", label: "Heavy outdoor / frequent travel" },
      { id: "other", label: "Other (specify)" },
    ],
    placeholder: "Describe where and how you use this device...",
  },
  {
    key: "priority",
    question: "2. What protection matters most to you?",
    options: [
      { id: "all", label: "Complete all-around protection" },
      { id: "theft", label: "Theft & burglary cover" },
      { id: "protection", label: "Screen & accidental damage cover" },
      { id: "warranty", label: "Extended hardware warranty" },
      { id: "other", label: "Other (specify)" },
    ],
    placeholder: "Describe the specific protection you are looking for...",
  },
  {
    key: "handling",
    question: "3. How is the device carried or shared?",
    options: [
      { id: "personal", label: "Personal daily carry everywhere" },
      { id: "shared", label: "Shared with family / team" },
      { id: "stationary", label: "Stays fixed in one place" },
      { id: "other", label: "Other (specify)" },
    ],
    placeholder: "Describe how the device is handled or shared...",
  },
  {
    key: "concern",
    question: "4. Any past repair or durability concern?",
    options: [
      { id: "pristine", label: "No issues — brand new / pristine" },
      { id: "drops", label: "Worried about screen cracks / drops" },
      { id: "hardware", label: "Concerned about battery / hardware faults" },
      { id: "other", label: "Other (specify)" },
    ],
    placeholder: "Describe any specific risk or durability concern...",
  },
  {
    key: "budget",
    question: "5. What is your budget & coverage preference?",
    options: [
      { id: "balanced", label: "Balanced value & coverage" },
      { id: "lowest", label: "Lowest annual premium" },
      { id: "max", label: "Maximum coverage limit" },
      { id: "other", label: "Other (specify)" },
    ],
    placeholder: "Specify your budget or coverage requirement...",
  },
];

function InteractiveSelect({ id, value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const selectedOption = options.find((o) => o.id === value) || options[0];

  useEffect(() => {
    function handleOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  return (
    <div ref={wrapRef} className={`iselect-wrap ${open ? "is-open" : ""}`}>
      <button
        id={id}
        type="button"
        className="iselect-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>{selectedOption?.label}</span>
        <span className="iselect-arrow" aria-hidden="true">
          ▾
        </span>
      </button>

      {open && (
        <ul className="iselect-menu" role="listbox" aria-labelledby={id}>
          {options.map((opt) => {
            const isSelected = opt.id === value;
            return (
              <li key={opt.id} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  className={`iselect-option ${isSelected ? "is-selected" : ""}`}
                  onClick={() => {
                    onChange(opt.id);
                    setOpen(false);
                  }}
                >
                  <span>{opt.label}</span>
                  {isSelected && <span aria-hidden="true">✓</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function PolicyPage() {
  const router = useRouter();
  const [user, setUser] = useState(() => getCachedUser());
  const [loading, setLoading] = useState(() => !getCachedUser());
  const [walletBalance, setWalletBalance] = useState(
    () => Number(getCachedApiData("/api/v1/wallet/me")?.available_balance_inr || 0)
  );
  const [ownedPolicyIds, setOwnedPolicyIds] = useState(
    () => (getCachedApiData("/api/v1/policies/my")?.policies || []).map((p) => p.policy_id)
  );
  const [registeredDevices, setRegisteredDevices] = useState(
    () => getCachedApiData("/api/v1/devices")?.devices || []
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarFilterQuery, setSidebarFilterQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedDeviceFilterId, setSelectedDeviceFilterId] = useState(null);
  const [hiddenDeviceIds, setHiddenDeviceIds] = useState([]);
  const [expandedPolicyId, setExpandedPolicyId] = useState(null);
  const [highlightedPlans, setHighlightedPlans] = useState({});

  const planRefs = useRef({});

  // Claim modal state
  const [claimModalPolicy, setClaimModalPolicy] = useState(null);
  const [paymentMode, setPaymentMode] = useState("wallet");
  const [manualMethod, setManualMethod] = useState("upi");
  const [upiId, setUpiId] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [bankName, setBankName] = useState("HDFC Bank");
  const [autoPay, setAutoPay] = useState(true);
  const [topupAmount, setTopupAmount] = useState("");
  const [addingMoney, setAddingMoney] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState("");
  const [claimSuccess, setClaimSuccess] = useState("");

  // Device registration modal state
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [deviceStep, setDeviceStep] = useState("form"); // "form" | "questions"
  const [lastSavedDevice, setLastSavedDevice] = useState(null);
  const [prefAnswers, setPrefAnswers] = useState({
    usage: "commute",
    priority: "all",
    handling: "personal",
    concern: "pristine",
    budget: "balanced",
  });
  const [prefOtherText, setPrefOtherText] = useState({
    usage: "",
    priority: "",
    handling: "",
    concern: "",
    budget: "",
  });
  const [recommendedForYouIds, setRecommendedForYouIds] = useState([]);
  const [deviceGateNotice, setDeviceGateNotice] = useState("");
  const [deviceForm, setDeviceForm] = useState({
    category: "smartphone",
    brand: "",
    model: "",
    purchase_year: 2025,
    purchase_price_inr: "",
    condition: "good",
    identifier: "",
    custom_description: "",
  });
  const [savingDevice, setSavingDevice] = useState(false);
  const [deviceError, setDeviceError] = useState("");

  // Save AI Assistant chat state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      text: "Hi! I'm Save, your InsureSave assistant. Register your device below Filters or ask me to recommend, compare, or check coverage for your gadgets.",
      chips: ["Recommend a plan", "Register my phone", "Compare plans"],
    },
  ]);

  useEffect(() => {
    let active = true;
    Promise.all([getCurrentUser(), getWalletSummary(), getMyPolicies(), getRegisteredDevices()])
      .then(([currentUser, walletData, myPoliciesData, devicesData]) => {
        if (!active) return;
        if (!currentUser) {
          router.replace("/login");
          return;
        }
        setUser(currentUser);
        setWalletBalance(Number(walletData?.available_balance_inr || 0));
        setOwnedPolicyIds((myPoliciesData?.policies || []).map((p) => p.policy_id));
        setRegisteredDevices(devicesData?.devices || []);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        if (err?.status === 401) {
          router.replace("/login");
          return;
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  const visibleSidebarCategories = useMemo(() => {
    const q = sidebarFilterQuery.trim().toLowerCase();
    if (!q) return POLICY_CATEGORIES;
    return POLICY_CATEGORIES.filter((cat) => cat.label.toLowerCase().includes(q));
  }, [sidebarFilterQuery]);

  const availablePolicies = useMemo(
    () => POLICIES_DATA.filter((policy) => !ownedPolicyIds.includes(policy.id)),
    [ownedPolicyIds]
  );

  const visibleDevices = useMemo(
    () => registeredDevices.filter((dev) => !hiddenDeviceIds.includes(dev.id)),
    [registeredDevices, hiddenDeviceIds]
  );

  const selectedFilterDevice = useMemo(
    () => visibleDevices.find((dev) => dev.id === selectedDeviceFilterId) || null,
    [visibleDevices, selectedDeviceFilterId]
  );

  const filteredPolicies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return availablePolicies.filter((policy) => {
      const matchesCategory =
        selectedCategories.length === 0 || selectedCategories.includes(policy.category);
      if (!matchesCategory) return false;

      if (selectedFilterDevice && !policy.eligibleCategories.includes(selectedFilterDevice.category)) {
        return false;
      }

      if (!q) return true;
      return (
        policy.title.toLowerCase().includes(q) ||
        policy.subtitle.toLowerCase().includes(q) ||
        policy.categoryLabel.toLowerCase().includes(q) ||
        policy.highlights.some((h) => h.toLowerCase().includes(q))
      );
    });
  }, [availablePolicies, searchQuery, selectedCategories, selectedFilterDevice]);

  function toggleCategory(categoryId) {
    setSelectedCategories((prev) =>
      prev.includes(categoryId) ? prev.filter((id) => id !== categoryId) : [...prev, categoryId]
    );
  }

  function clearAllFilters() {
    setSearchQuery("");
    setSidebarFilterQuery("");
    setSelectedCategories([]);
    setSelectedDeviceFilterId(null);
    setHighlightedPlans({});
  }

  function handleHideDeviceFilter(e, deviceId) {
    e.stopPropagation();
    setHiddenDeviceIds((prev) => (prev.includes(deviceId) ? prev : [...prev, deviceId]));
    if (selectedDeviceFilterId === deviceId) {
      setSelectedDeviceFilterId(null);
    }
  }

  function hasMatchingDevice(policy) {
    return registeredDevices.some((dev) => policy.eligibleCategories.includes(dev.category));
  }

  function openDeviceModal(prefill = {}, notice = "") {
    setDeviceError("");
    setDeviceGateNotice(notice);
    setDeviceStep("form");
    setLastSavedDevice(null);
    setDeviceForm((prev) => ({
      ...prev,
      category: prefill.category || prev.category || "smartphone",
      brand: prefill.brand || "",
      model: prefill.model || "",
      purchase_year: prefill.purchase_year || 2025,
      purchase_price_inr: prefill.purchase_price_inr ? String(prefill.purchase_price_inr) : "",
      condition: prefill.condition || "good",
      identifier: "",
      custom_description: "",
    }));
    setDeviceModalOpen(true);
  }

  function openClaimModal(policy) {
    if (!hasMatchingDevice(policy)) {
      const preferredCat = policy.eligibleCategories[0] || "smartphone";
      openDeviceModal(
        { category: preferredCat },
        `Please register your ${preferredCat} first before claiming "${policy.title}".`
      );
      return;
    }

    setClaimError("");
    setClaimSuccess("");
    setClaimModalPolicy(policy);
    if (walletBalance >= policy.premiumInr) {
      setPaymentMode("wallet");
    } else if (walletBalance > 0) {
      setPaymentMode("split");
    } else {
      setPaymentMode("manual");
    }
  }

  async function handleDeviceSubmit(e) {
    e.preventDefault();
    setDeviceError("");
    const price = Number(deviceForm.purchase_price_inr);
    if (!deviceForm.brand.trim() || !deviceForm.model.trim()) {
      setDeviceError("Brand and model are required.");
      return;
    }
    if (!price || price <= 0) {
      setDeviceError("Please enter a valid approximate purchase price in ₹.");
      return;
    }

    setSavingDevice(true);
    try {
      const created = await registerDevice({
        category: deviceForm.category,
        brand: deviceForm.brand.trim(),
        model: deviceForm.model.trim(),
        purchase_year: Number(deviceForm.purchase_year),
        purchase_price_inr: price,
        condition: deviceForm.condition,
        identifier: deviceForm.identifier.trim() || null,
        custom_description: deviceForm.custom_description.trim() || null,
      });
      setRegisteredDevices((prev) => [created, ...prev]);
      setLastSavedDevice(created);
      setDeviceStep("questions");
      setDeviceGateNotice("");
    } catch (err) {
      setDeviceError(err.message || "Could not register device.");
    } finally {
      setSavingDevice(false);
    }
  }

  function handleRecommendationSubmit(e) {
    e.preventDefault();
    if (!lastSavedDevice) {
      setDeviceModalOpen(false);
      return;
    }

    const eligible = availablePolicies.filter((p) =>
      p.eligibleCategories.includes(lastSavedDevice.category)
    );
    const customBlob = Object.values(prefOtherText).join(" ").toLowerCase();

    const scored = eligible
      .map((plan) => {
        let score = 50;
        if (prefAnswers.priority === plan.category) score += 30;
        if (prefAnswers.priority === "all") score += 15;
        if (
          (prefAnswers.usage === "commute" || prefAnswers.usage === "outdoor" || prefAnswers.handling === "personal") &&
          (plan.category === "theft" || plan.category === "protection")
        ) {
          score += 15;
        }
        if ((prefAnswers.usage === "home" || prefAnswers.handling === "stationary") && plan.category === "warranty") {
          score += 15;
        }
        if (prefAnswers.concern === "drops" && plan.category === "protection") score += 18;
        if (prefAnswers.concern === "hardware" && plan.category === "warranty") score += 18;
        if (lastSavedDevice.condition === "damaged" && plan.category === "protection") {
          score -= 35;
        }
        if (prefAnswers.budget === "lowest") {
          score += Math.max(0, 20 - Math.round(plan.premiumInr / 50));
        } else if (prefAnswers.budget === "max") {
          score += Math.round(plan.premiumInr / 45);
        }
        if (customBlob) {
          if ((customBlob.includes("theft") || customBlob.includes("stolen") || customBlob.includes("travel")) && plan.category === "theft") score += 20;
          if ((customBlob.includes("screen") || customBlob.includes("drop") || customBlob.includes("water")) && plan.category === "protection") score += 20;
          if ((customBlob.includes("warranty") || customBlob.includes("battery") || customBlob.includes("repair")) && plan.category === "warranty") score += 20;
        }
        return { plan, score };
      })
      .sort((a, b) => b.score - a.score);

    const recIds = scored.map((item) => item.plan.id);
    setRecommendedForYouIds(recIds);

    const highlightMap = {};
    scored.forEach((item, idx) => {
      highlightMap[item.plan.id] = idx === 0 ? "BEST_MATCH" : "GOOD_VALUE";
    });
    setHighlightedPlans(highlightMap);

    setDeviceModalOpen(false);
    setClaimSuccess(
      recIds.length > 0
        ? `Personalized recommendations ready for your ${lastSavedDevice.brand} ${lastSavedDevice.model}!`
        : `Saved ${lastSavedDevice.brand} ${lastSavedDevice.model}.`
    );

    if (recIds.length > 0) {
      setTimeout(() => {
        const el = planRefs.current[recIds[0]];
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 150);
    }
  }

  function applyAssistantActions(res) {
    const recMap = {};
    (res?.recommendations || []).forEach((rec) => {
      recMap[rec.plan_id] = rec.label;
    });
    if (Object.keys(recMap).length > 0) {
      setHighlightedPlans(recMap);
    }

    (res?.actions || []).forEach((act) => {
      if (act.type === "OPEN_DEVICE_REGISTRATION") {
        openDeviceModal({
          category: act.payload?.prefill_category || "smartphone",
          brand: act.payload?.brand || "",
        });
      } else if (act.type === "CONFIRM_DEVICE") {
        openDeviceModal(act.payload || {}, "Confirm your extracted device details below:");
      } else if (act.type === "APPLY_FILTER") {
        const cats = (act.payload?.categories || []).map((c) => c.toLowerCase());
        setSelectedCategories(cats);
      } else if (act.type === "CLEAR_FILTERS") {
        clearAllFilters();
      } else if (act.type === "HIGHLIGHT_PLANS") {
        const ids = act.payload?.plan_ids || [];
        if (ids.length > 0 && Object.keys(recMap).length === 0) {
          const map = {};
          ids.forEach((id, idx) => {
            map[id] = idx === 0 ? "BEST_MATCH" : "GOOD_VALUE";
          });
          setHighlightedPlans(map);
        }
      } else if (act.type === "SCROLL_TO_PLAN" && act.payload?.plan_id) {
        const el = planRefs.current[act.payload.plan_id];
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      } else if (act.type === "OPEN_PLAN_DETAILS" && act.payload?.plan_id) {
        setExpandedPolicyId(act.payload.plan_id);
      } else if (act.type === "OPEN_CLAIM_FLOW" && act.payload?.plan_id) {
        const target = POLICIES_DATA.find((p) => p.id === act.payload.plan_id);
        if (target) {
          openClaimModal(target);
        }
      }
    });
  }

  async function sendToSave(messageText) {
    const trimmed = messageText.trim();
    if (!trimmed || chatSending) return;

    setChatMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: trimmed },
    ]);
    setChatInput("");
    setChatSending(true);

    try {
      const res = await chatWithSaveAssistant({
        message: trimmed,
        ui_state: {
          active_filters: selectedCategories,
          search_query: searchQuery,
          visible_plan_ids: filteredPolicies.map((p) => p.id),
          device_registered: registeredDevices.length > 0,
        },
      });
      setChatMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: res.message,
          recommendations: res.recommendations || [],
          chips: res.follow_up_chips || [],
        },
      ]);
      applyAssistantActions(res);
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text: err.message || "Sorry, I couldn't process that right now.",
          chips: ["Recommend a plan", "Register my device"],
        },
      ]);
    } finally {
      setChatSending(false);
    }
  }

  async function handleQuickTopup() {
    const amt = Number(topupAmount);
    if (!amt || amt <= 0) {
      setClaimError("Enter a valid top-up amount.");
      return;
    }
    setClaimError("");
    setAddingMoney(true);
    try {
      const res = await addWalletMoney({
        amount: amt,
        payment_method: "paytm",
        note: "Quick top-up for policy claim",
      });
      const updatedBal = Number(res?.wallet?.available_balance_inr ?? walletBalance + amt);
      setWalletBalance(updatedBal);
      setTopupAmount("");
      if (claimModalPolicy && updatedBal >= claimModalPolicy.premiumInr) {
        setPaymentMode("wallet");
      }
    } catch (err) {
      setClaimError(err.message || "Could not add money to wallet.");
    } finally {
      setAddingMoney(false);
    }
  }

  async function handleConfirmClaim(e) {
    e.preventDefault();
    if (!claimModalPolicy) return;
    setClaimError("");

    const needsManualFields =
      paymentMode === "manual" || (paymentMode === "split" && remainingManualAmount > 0);
    if (needsManualFields) {
      if (manualMethod === "upi" && !upiId.trim().includes("@")) {
        setClaimError("Please enter a valid UPI ID (e.g. name@okaxis or 9876543210@paytm).");
        return;
      }
      if (manualMethod === "card" && cardNumber.replace(/\s+/g, "").length < 12) {
        setClaimError("Please enter a valid card number.");
        return;
      }
    }

    setClaiming(true);
    try {
      const methodLabel = autoPay ? `${manualMethod}_autopay` : manualMethod;
      const res = await claimPolicy({
        policy_id: claimModalPolicy.id,
        title: claimModalPolicy.title,
        category: claimModalPolicy.category,
        coverage_limit: claimModalPolicy.coverageLimit,
        premium_inr: claimModalPolicy.premiumInr,
        payment_mode: paymentMode,
        manual_payment_method: paymentMode === "wallet" ? null : methodLabel,
      });
      setWalletBalance(Number(res?.wallet_balance_inr ?? walletBalance));
      setOwnedPolicyIds((prev) =>
        prev.includes(claimModalPolicy.id) ? prev : [...prev, claimModalPolicy.id]
      );
      setClaimSuccess(res?.message || "Policy activated and added to My Insurance.");
      setClaimModalPolicy(null);
      router.push("/profile");
    } catch (err) {
      setClaimError(err.message || "Unable to claim policy.");
    } finally {
      setClaiming(false);
    }
  }

  if (loading) {
    return (
      <AppShell user={user}>
        <div className="card">
          <p>Loading policies &amp; insurance...</p>
        </div>
      </AppShell>
    );
  }

  const walletCoverAmount = claimModalPolicy
    ? Math.min(walletBalance, claimModalPolicy.premiumInr)
    : 0;
  const remainingManualAmount = claimModalPolicy
    ? Math.max(0, claimModalPolicy.premiumInr - walletCoverAmount)
    : 0;

  return (
    <AppShell user={user} onLoggedOut={() => setUser(null)}>
      <section className="policy-page">
        {/* Top Row: "Policies & Insurance" on the left + Centered Pill Search Bar */}
        <div className="policy-top-row">
          <h1 className="policy-page-heading">Policies &amp; Insurance</h1>

          <div className="policy-search-bar-wrap">
            <div className="policy-search-box">
              <svg
                className="policy-search-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <line x1="20" y1="20" x2="16.2" y2="16.2" />
              </svg>
              <input
                type="search"
                className="policy-search-input"
                placeholder="Search for policies, insurance plans, theft, protection, warranty..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search policies and insurances"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="policy-search-clear"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          <div className="policy-top-spacer" aria-hidden="true" />
        </div>

        {claimSuccess && (
          <div className="alert alert-success policy-claim-banner">
            <span>{claimSuccess}</span>
            <Link href="/profile" className="btn policy-btn-sky btn-sm">
              View in My Insurance →
            </Link>
          </div>
        )}

        {/* Two-column layout: Left Sidebar Checkboxes + Register Device + Right Policy Results */}
        <div className="policy-layout">
          <div className="policy-sidebar-col">
            <aside className="card policy-sidebar" aria-label="Policy filters">
              <div className="policy-sidebar-top">
                <span className="policy-sidebar-title">Filters</span>
                {(selectedCategories.length > 0 || searchQuery || sidebarFilterQuery) && (
                  <button type="button" className="policy-clear-btn" onClick={clearAllFilters}>
                    CLEAR ALL
                  </button>
                )}
              </div>

              <div className="policy-filter-group">
                <button
                  type="button"
                  className="policy-filter-header"
                  onClick={() => setSidebarOpen((prev) => !prev)}
                  aria-expanded={sidebarOpen}
                >
                  <span>POLICIES &amp; INSURANCE</span>
                  <span>{sidebarOpen ? "⌃" : "⌄"}</span>
                </button>

                {sidebarOpen && (
                  <div className="policy-filter-body">
                    <div className="policy-mini-search">
                      <span className="policy-mini-search-icon" aria-hidden="true">
                        🔍
                      </span>
                      <input
                        type="text"
                        placeholder="Search Policy Type"
                        value={sidebarFilterQuery}
                        onChange={(e) => setSidebarFilterQuery(e.target.value)}
                        aria-label="Search policy type"
                      />
                    </div>

                    <div className="policy-checkbox-list">
                      {visibleSidebarCategories.map((cat) => {
                        const checked = selectedCategories.includes(cat.id);
                        const count = availablePolicies.filter((p) => p.category === cat.id).length;
                        return (
                          <label key={cat.id} className="policy-checkbox-item">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCategory(cat.id)}
                            />
                            <span className="policy-checkbox-label">{cat.label}</span>
                            <span className="policy-checkbox-count">({count})</span>
                          </label>
                        );
                      })}
                      {visibleSidebarCategories.length === 0 && (
                        <p className="policy-no-match">No matching policy type</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="policy-wallet-chip">
                <span>Wallet Balance</span>
                <strong>₹{walletBalance.toFixed(2)}</strong>
              </div>
            </aside>

            {/* Register Device Button below Filters Panel */}
            <div className="card policy-device-panel">
              <button
                type="button"
                className="btn policy-btn-sky btn-full"
                onClick={() => openDeviceModal()}
              >
                + Register Device
              </button>

              {registeredDevices.length === 0 ? (
                <p className="policy-device-hint">
                  Register your phone, laptop, or appliance before claiming device insurance.
                </p>
              ) : (
                <div className="policy-device-list">
                  <div className="policy-device-list-head">
                    <span className="policy-device-list-title">
                      Registered Devices ({visibleDevices.length})
                    </span>
                    {hiddenDeviceIds.length > 0 && (
                      <button
                        type="button"
                        className="policy-clear-btn"
                        onClick={() => setHiddenDeviceIds([])}
                      >
                        Show all ({registeredDevices.length})
                      </button>
                    )}
                  </div>
                  {visibleDevices.map((dev) => {
                    const isActiveFilter = selectedDeviceFilterId === dev.id;
                    return (
                      <div
                        key={dev.id}
                        role="button"
                        tabIndex={0}
                        className={`policy-device-item ${isActiveFilter ? "is-selected" : ""}`}
                        onClick={() =>
                          setSelectedDeviceFilterId(isActiveFilter ? null : dev.id)
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedDeviceFilterId(isActiveFilter ? null : dev.id);
                          }
                        }}
                        title="Click to filter plans for this device"
                      >
                        <button
                          type="button"
                          className="policy-device-remove-btn"
                          onClick={(e) => handleHideDeviceFilter(e, dev.id)}
                          aria-label={`Remove ${dev.brand} ${dev.model} from filter`}
                          title="Remove from Policy filter (delete permanently in Profile)"
                        >
                          &minus;
                        </button>
                        <strong>
                          {dev.brand} {dev.model}
                        </strong>
                        <span>
                          {dev.category} • ₹{Number(dev.purchase_price_inr).toLocaleString("en-IN")}
                          {dev.identifier_last4 ? ` • ****${dev.identifier_last4}` : ""}
                        </span>
                      </div>
                    );
                  })}
                  {visibleDevices.length === 0 && (
                    <p className="policy-device-hint">
                      All devices hidden from filter. Click &ldquo;Show all&rdquo; to restore.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Content Area */}
          <div className="policy-results">
            <div className="policy-results-bar">
              <p className="policy-results-meta">
                Showing {filteredPolicies.length} of {availablePolicies.length} available plans
                {selectedCategories.length > 0 &&
                  ` • Filtered by: ${selectedCategories
                    .map((id) => POLICY_CATEGORIES.find((c) => c.id === id)?.label)
                    .join(", ")}`}
              </p>
            </div>

            {filteredPolicies.length === 0 ? (
              <div className="card policy-empty-state">
                <h2>No policies found</h2>
                <p>Try adjusting your search query or selected policy checkboxes.</p>
                <button type="button" className="btn policy-btn-sky btn-sm" onClick={clearAllFilters}>
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="policy-list">
                {filteredPolicies.map((policy) => {
                  const isExpanded = expandedPolicyId === policy.id;
                  const isOwned = ownedPolicyIds.includes(policy.id);
                  const deviceEligible = hasMatchingDevice(policy);
                  const highlightLabel = highlightedPlans[policy.id];
                  return (
                    <article
                      key={policy.id}
                      ref={(el) => {
                        planRefs.current[policy.id] = el;
                      }}
                      className={`card policy-row-card ${isExpanded ? "is-expanded" : ""} ${
                        highlightLabel ? "is-highlighted" : ""
                      }`}
                    >
                      <div className="policy-row-main">
                        <div className="policy-row-top">
                          <span className="policy-card-tag">{policy.categoryLabel}</span>
                          <span className="policy-rating-pill">{policy.rating} ★</span>
                          {recommendedForYouIds.includes(policy.id) && (
                            <span className="policy-rec-for-you-badge">★ Recommended for you</span>
                          )}
                          {highlightLabel && !recommendedForYouIds.includes(policy.id) && (
                            <span className="policy-rec-badge">
                              {highlightLabel.replace(/_/g, " ")}
                            </span>
                          )}
                          {isOwned && <span className="policy-owned-pill">Active in My Insurance</span>}
                          {!deviceEligible && (
                            <span className="policy-preview-pill">Preview Only (Register Device)</span>
                          )}
                        </div>

                        <h2>{policy.title}</h2>
                        <p className="policy-row-subtitle">{policy.subtitle}</p>

                        <ul className="policy-points">
                          {policy.highlights.map((point) => (
                            <li key={point}>{point}</li>
                          ))}
                        </ul>

                        {isExpanded && (
                          <div className="policy-extra-details">
                            <span>
                              <strong>Waiting Period:</strong> {policy.waitingPeriodDays} days
                            </span>
                            <span>
                              <strong>Eligible Devices:</strong> {policy.eligibleCategories.join(", ")}
                            </span>
                            <span>
                              <strong>Key Exclusion:</strong> {policy.exclusion}
                            </span>
                            <span>
                              <strong>Claim Process:</strong> {policy.claimProcess}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="policy-row-aside">
                        <div className="policy-price-block">
                          <span className="policy-premium">{policy.premium}</span>
                          <span className="policy-coverage">Coverage: {policy.coverageLimit}</span>
                        </div>

                        <button
                          type="button"
                          className={`btn ${isExpanded ? "policy-btn-sky" : "policy-btn-outline"} btn-full`}
                          onClick={() => setExpandedPolicyId(isExpanded ? null : policy.id)}
                        >
                          {isExpanded ? "Hide Details" : "View Details"}
                        </button>

                        <button
                          type="button"
                          className="btn policy-btn-sky btn-full"
                          onClick={() => openClaimModal(policy)}
                        >
                          {!deviceEligible
                            ? "Register Device to Claim"
                            : isOwned
                              ? "Claim Again"
                              : "Claim"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Floating Save AI Insurance Assistant (Icon-only chat button) */}
      <button
        type="button"
        className="save-fab"
        onClick={() => setChatOpen((prev) => !prev)}
        aria-label={chatOpen ? "Close Save AI Insurance Assistant" : "Open Save AI Insurance Assistant"}
        title="Ask Save AI"
      >
        {chatOpen ? (
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        )}
      </button>

      {chatOpen && (
        <aside className="card save-chat-drawer" aria-label="Save AI Insurance Assistant">
          <div className="save-chat-header">
            <div>
              <strong>Save</strong>
              <span>InsureSave AI Insurance Assistant</span>
            </div>
            <button
              type="button"
              className="modal-close-btn"
              onClick={() => setChatOpen(false)}
              aria-label="Close Save chat"
            >
              ✕
            </button>
          </div>

          <div className="save-chat-messages">
            {chatMessages.map((msg) => (
              <div key={msg.id} className={`save-msg save-msg-${msg.role}`}>
                <p style={{ whiteSpace: "pre-line" }}>{msg.text}</p>
                {msg.recommendations && msg.recommendations.length > 0 && (
                  <div className="save-rec-list">
                    {msg.recommendations.map((rec) => (
                      <div key={rec.plan_id} className="save-rec-chip">
                        <strong>{rec.label.replace(/_/g, " ")}</strong>
                        <span>{rec.reason}</span>
                      </div>
                    ))}
                  </div>
                )}
                {msg.chips && msg.chips.length > 0 && (
                  <div className="save-chips-row">
                    {msg.chips.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        className="save-chip-btn"
                        onClick={() => sendToSave(chip)}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {chatSending && <div className="save-msg save-msg-assistant">Save is thinking...</div>}
          </div>

          <form
            className="save-chat-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              sendToSave(chatInput);
            }}
          >
            <input
              type="text"
              className="input"
              placeholder="Ask Save about plans, devices, claims..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
            />
            <button type="submit" className="btn policy-btn-sky btn-sm" disabled={chatSending}>
              Send
            </button>
          </form>
        </aside>
      )}

      {/* Device Registration & Personalization Modal */}
      {deviceModalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="device-modal-title"
        >
          <div className="card modal-card">
            <div className="modal-header">
              <div>
                <span className="policy-card-tag">
                  {deviceStep === "form" ? "Device Registration" : "Personalize Cover"}
                </span>
                <h2 id="device-modal-title" style={{ marginTop: "8px" }}>
                  {deviceStep === "form"
                    ? "Register Your Device"
                    : `Personalize for ${lastSavedDevice?.brand || ""} ${lastSavedDevice?.model || ""}`}
                </h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setDeviceModalOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            {deviceStep === "form" ? (
              <>
                {deviceGateNotice && <div className="alert alert-error">{deviceGateNotice}</div>}
                {deviceError && <div className="alert alert-error">{deviceError}</div>}

                <form className="form-stack" onSubmit={handleDeviceSubmit}>
                  <div className="field">
                    <label htmlFor="device-category">Device Category</label>
                    <select
                      id="device-category"
                      className="input"
                      value={deviceForm.category}
                      onChange={(e) => setDeviceForm((p) => ({ ...p, category: e.target.value }))}
                    >
                      {DEVICE_CATEGORY_GROUPS.map((grp) => (
                        <optgroup key={grp.group} label={grp.group}>
                          {grp.items.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>

                  {deviceForm.category === "other" && (
                    <div className="field">
                      <label htmlFor="device-custom-desc">Describe Device</label>
                      <input
                        id="device-custom-desc"
                        type="text"
                        className="input"
                        placeholder="e.g. Drone, E-Reader"
                        value={deviceForm.custom_description}
                        onChange={(e) =>
                          setDeviceForm((p) => ({ ...p, custom_description: e.target.value }))
                        }
                      />
                    </div>
                  )}

                  <div className="quick-topup-row">
                    <div className="field" style={{ flex: 1 }}>
                      <label htmlFor="device-brand">Brand</label>
                      <input
                        id="device-brand"
                        type="text"
                        className="input"
                        placeholder="e.g. Apple, Samsung"
                        value={deviceForm.brand}
                        onChange={(e) => setDeviceForm((p) => ({ ...p, brand: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="field" style={{ flex: 1 }}>
                      <label htmlFor="device-model">Model</label>
                      <input
                        id="device-model"
                        type="text"
                        className="input"
                        placeholder="e.g. iPhone 15"
                        value={deviceForm.model}
                        onChange={(e) => setDeviceForm((p) => ({ ...p, model: e.target.value }))}
                        required
                      />
                    </div>
                  </div>

                  <div className="quick-topup-row">
                    <div className="field" style={{ flex: 1 }}>
                      <label htmlFor="device-year">Purchase Year</label>
                      <input
                        id="device-year"
                        type="number"
                        min="2010"
                        max="2027"
                        className="input"
                        value={deviceForm.purchase_year}
                        onChange={(e) =>
                          setDeviceForm((p) => ({ ...p, purchase_year: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div className="field" style={{ flex: 1 }}>
                      <label htmlFor="device-price">Approx. Price (₹)</label>
                      <input
                        id="device-price"
                        type="number"
                        min="100"
                        className="input"
                        placeholder="e.g. 70000"
                        value={deviceForm.purchase_price_inr}
                        onChange={(e) =>
                          setDeviceForm((p) => ({ ...p, purchase_price_inr: e.target.value }))
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="quick-topup-row">
                    <div className="field" style={{ flex: 1 }}>
                      <label htmlFor="device-condition">Condition</label>
                      <select
                        id="device-condition"
                        className="input"
                        value={deviceForm.condition}
                        onChange={(e) =>
                          setDeviceForm((p) => ({ ...p, condition: e.target.value }))
                        }
                      >
                        <option value="new">New</option>
                        <option value="good">Good</option>
                        <option value="used">Used</option>
                        <option value="damaged">Damaged</option>
                      </select>
                    </div>
                    <div className="field" style={{ flex: 1 }}>
                      <label htmlFor="device-identifier">IMEI / Serial / Reg No.</label>
                      <input
                        id="device-identifier"
                        type="text"
                        className="input"
                        placeholder="Last 4 digits stored securely"
                        value={deviceForm.identifier}
                        onChange={(e) =>
                          setDeviceForm((p) => ({ ...p, identifier: e.target.value }))
                        }
                      />
                    </div>
                  </div>

                  <div className="modal-actions">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setDeviceModalOpen(false)}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn policy-btn-sky" disabled={savingDevice}>
                      {savingDevice ? "Saving..." : "Save Device"}
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <form className="form-stack" onSubmit={handleRecommendationSubmit}>
                <div className="alert alert-success">
                  Device saved! Answer these quick questions so we can tailor recommendations.
                </div>

                {QUESTIONNAIRE_CONFIG.map((q) => (
                  <div key={q.key} className="field">
                    <label htmlFor={`q-${q.key}`}>{q.question}</label>
                    <InteractiveSelect
                      id={`q-${q.key}`}
                      value={prefAnswers[q.key]}
                      options={q.options}
                      onChange={(val) =>
                        setPrefAnswers((prev) => ({ ...prev, [q.key]: val }))
                      }
                    />
                    {prefAnswers[q.key] === "other" && (
                      <input
                        type="text"
                        className="input"
                        style={{ marginTop: "6px" }}
                        placeholder={q.placeholder}
                        value={prefOtherText[q.key]}
                        onChange={(e) =>
                          setPrefOtherText((prev) => ({ ...prev, [q.key]: e.target.value }))
                        }
                        required
                      />
                    )}
                  </div>
                ))}

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setDeviceModalOpen(false)}
                  >
                    Skip
                  </button>
                  <button type="submit" className="btn policy-btn-sky">
                    Show Recommended Plans
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Claim & Pay Modal */}
      {claimModalPolicy && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="claim-modal-title"
        >
          <div className="card modal-card">
            <div className="modal-header">
              <div>
                <span className="policy-card-tag">{claimModalPolicy.categoryLabel}</span>
                <h2 id="claim-modal-title" style={{ marginTop: "8px" }}>
                  Claim {claimModalPolicy.title}
                </h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setClaimModalPolicy(null)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div className="claim-summary-box">
              <div>
                <span>Plan Premium</span>
                <strong>₹{claimModalPolicy.premiumInr.toFixed(2)}</strong>
              </div>
              <div>
                <span>Saved Wallet Balance</span>
                <strong>₹{walletBalance.toFixed(2)}</strong>
              </div>
            </div>

            {claimError && <div className="alert alert-error">{claimError}</div>}

            <form className="form-stack" onSubmit={handleConfirmClaim}>
              <div className="field">
                <label>Choose Payment Method</label>
                <div className="claim-mode-list">
                  <label
                    className={`claim-mode-option ${paymentMode === "wallet" ? "is-selected" : ""}`}
                    onClick={() => setPaymentMode("wallet")}
                  >
                    <input
                      type="radio"
                      name="paymentMode"
                      value="wallet"
                      checked={paymentMode === "wallet"}
                      onChange={() => setPaymentMode("wallet")}
                    />
                    <span>
                      <strong>Pay from Wallet</strong> — Use ₹{claimModalPolicy.premiumInr.toFixed(2)} from saved wallet money
                      {walletBalance < claimModalPolicy.premiumInr && " (Insufficient balance — add money below)"}
                    </span>
                  </label>

                  <label
                    className={`claim-mode-option ${paymentMode === "split" ? "is-selected" : ""}`}
                    onClick={() => setPaymentMode("split")}
                  >
                    <input
                      type="radio"
                      name="paymentMode"
                      value="split"
                      checked={paymentMode === "split"}
                      onChange={() => setPaymentMode("split")}
                    />
                    <span>
                      <strong>Wallet + Manual Pay</strong> — Use ₹{walletCoverAmount.toFixed(2)} from wallet + ₹
                      {remainingManualAmount.toFixed(2)} manual pay
                    </span>
                  </label>

                  <label
                    className={`claim-mode-option ${paymentMode === "manual" ? "is-selected" : ""}`}
                    onClick={() => setPaymentMode("manual")}
                  >
                    <input
                      type="radio"
                      name="paymentMode"
                      value="manual"
                      checked={paymentMode === "manual"}
                      onChange={() => setPaymentMode("manual")}
                    />
                    <span>
                      <strong>Manual Pay</strong> — Pay full ₹{claimModalPolicy.premiumInr.toFixed(2)} directly
                    </span>
                  </label>
                </div>
              </div>

              {(paymentMode === "manual" || paymentMode === "split") && (
                <div className="quick-topup-box">
                  <div className="field">
                    <label htmlFor="manual-pay-method">Payment Option</label>
                    <select
                      id="manual-pay-method"
                      className="input"
                      value={manualMethod}
                      onChange={(e) => setManualMethod(e.target.value)}
                    >
                      {MANUAL_METHODS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {manualMethod === "upi" && (
                    <div className="field">
                      <label htmlFor="claim-upi-id">UPI ID</label>
                      <input
                        id="claim-upi-id"
                        type="text"
                        className="input"
                        placeholder="e.g. yourname@paytm"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                      />
                    </div>
                  )}

                  {manualMethod === "card" && (
                    <div className="quick-topup-row">
                      <input
                        type="text"
                        className="input"
                        placeholder="Card Number (16 digits)"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                      />
                      <input
                        type="text"
                        className="input"
                        style={{ maxWidth: "120px" }}
                        placeholder="MM/YY"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                      />
                    </div>
                  )}

                  {manualMethod === "netbanking" && (
                    <div className="field">
                      <label htmlFor="claim-bank-select">Select Bank</label>
                      <select
                        id="claim-bank-select"
                        className="input"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                      >
                        <option value="HDFC Bank">HDFC Bank</option>
                        <option value="ICICI Bank">ICICI Bank</option>
                        <option value="SBI">State Bank of India</option>
                        <option value="Axis Bank">Axis Bank</option>
                      </select>
                    </div>
                  )}

                  <label className="policy-checkbox-item" style={{ padding: "4px 0" }}>
                    <input
                      type="checkbox"
                      checked={autoPay}
                      onChange={(e) => setAutoPay(e.target.checked)}
                    />
                    <span className="policy-checkbox-label">
                      Enable Auto-Pay for automatic policy renewal
                    </span>
                  </label>
                </div>
              )}

              {walletBalance < claimModalPolicy.premiumInr && (
                <div className="quick-topup-box">
                  <label htmlFor="quick-topup-input">
                    Need more in your wallet? Quick Add Money (₹)
                  </label>
                  <div className="quick-topup-row">
                    <input
                      id="quick-topup-input"
                      type="number"
                      min="1"
                      step="1"
                      className="input"
                      placeholder="e.g. 500"
                      value={topupAmount}
                      onChange={(e) => setTopupAmount(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={handleQuickTopup}
                      disabled={addingMoney}
                    >
                      {addingMoney ? "Adding..." : "Add to Wallet"}
                    </button>
                  </div>
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setClaimModalPolicy(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn policy-btn-sky" disabled={claiming}>
                  {claiming ? "Processing..." : "Proceed & Claim"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
