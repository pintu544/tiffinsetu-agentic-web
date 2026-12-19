// data.js — Pure data and logic for catalog, cart, delivery, grounded answering
// No DOM, exported for tests

export const CATALOG = {
  thalis: [
    {
      id: 'thali_veg',
      name: 'Veg Thali',
      description: 'Dal, sabzi, roti, rice, pickle',
      price: 80,
      veg: true,
      available: true,
      category: 'meal'
    },
    {
      id: 'thali_nonveg',
      name: 'Chicken Thali',
      description: 'Chicken curry, dal, roti, rice',
      price: 120,
      veg: false,
      available: true,
      category: 'meal'
    }
  ],
  kirana: [
    {
      id: 'rice_basmati',
      name: 'Basmati Rice',
      description: '1 kg pack',
      price: 90,
      veg: true,
      available: true,
      stock: 25,
      category: 'staple'
    },
    {
      id: 'dal_toor',
      name: 'Toor Dal',
      description: '500g pack',
      price: 65,
      veg: true,
      available: true,
      stock: 18,
      category: 'staple'
    },
    {
      id: 'atta',
      name: 'Wheat Flour (Atta)',
      description: '5 kg pack',
      price: 220,
      veg: true,
      available: true,
      stock: 12,
      category: 'staple'
    },
    {
      id: 'oil_mustard',
      name: 'Mustard Oil',
      description: '1 litre bottle',
      price: 180,
      veg: true,
      available: true,
      stock: 8,
      category: 'staple'
    }
  ]
};

export const DELIVERY_ZONES = [
  { zone: 'Andheri', fee: 20, minTime: 30, maxTime: 45 },
  { zone: 'Bandra', fee: 25, minTime: 35, maxTime: 50 },
  { zone: 'Juhu', fee: 30, minTime: 40, maxTime: 60 },
  { zone: 'Versova', fee: 15, minTime: 25, maxTime: 40 }
];

export function getAllItems() {
  return [...CATALOG.thalis, ...CATALOG.kirana];
}

export function getItemById(id) {
  return getAllItems().find(item => item.id === id);
}

export function calculateCartTotal(items) {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

export function estimateDelivery(zone, subtotal) {
  const zoneData = DELIVERY_ZONES.find(z => z.zone.toLowerCase() === zone.toLowerCase());
  if (!zoneData) {
    return { error: `Delivery not available to ${zone}` };
  }
  
  const deliveryFee = subtotal >= 300 ? 0 : zoneData.fee;
  const total = subtotal + deliveryFee;
  const freeDeliveryMessage = subtotal >= 300 ? ' (free delivery on orders ≥₹300)' : '';
  
  return {
    zone: zoneData.zone,
    fee: deliveryFee,
    minTime: zoneData.minTime,
    maxTime: zoneData.maxTime,
    total,
    message: `Delivery to ${zoneData.zone}: ₹${deliveryFee}${freeDeliveryMessage}, ${zoneData.minTime}-${zoneData.maxTime} mins`
  };
}

// Grounded demo answering — deterministic, rule-based, labelled as demo
export function answerQuery(query) {
  const q = query.toLowerCase();
  
  // Hinglish + English keyword recognition
  const hasMenuKeyword = /menu|thali|khana|meal|today|aaj|kal/.test(q);
  const hasVegKeyword = /veg|vegetarian|shakahari/.test(q);
  const hasPriceKeyword = /price|kitna|cost|kharcha/.test(q);
  const hasStockKeyword = /stock|available|milega/.test(q);
  const hasDeliveryKeyword = /delivery|bhej|courier|time|zone/.test(q);
  const hasCartKeyword = /add|cart|order/.test(q);
  
  // Menu queries
  if (hasMenuKeyword) {
    const vegItems = CATALOG.thalis.filter(t => t.veg);
    const response = {
      answer: `Today's menu: ${CATALOG.thalis.map(t => `${t.name} (₹${t.price})`).join(', ')}. All items are freshly prepared.`,
      grounded: 'catalog.thalis',
      items: CATALOG.thalis
    };
    return response;
  }
  
  // Veg options
  if (hasVegKeyword) {
    const vegItems = getAllItems().filter(i => i.veg);
    return {
      answer: `We have ${vegItems.length} vegetarian items: ${vegItems.slice(0, 4).map(i => i.name).join(', ')}${vegItems.length > 4 ? '...' : ''}.`,
      grounded: 'catalog.veg_filter',
      items: vegItems
    };
  }
  
  // Price queries — try to extract item name
  if (hasPriceKeyword) {
    for (const item of getAllItems()) {
      const itemWords = item.name.toLowerCase().split(' ');
      if (itemWords.some(word => q.includes(word))) {
        return {
          answer: `${item.name} costs ₹${item.price}.`,
          grounded: `catalog.item.${item.id}`,
          item
        };
      }
    }
    return {
      answer: 'Which item would you like the price for? Try: veg thali, chicken thali, basmati rice, toor dal.',
      grounded: 'clarification'
    };
  }
  
  // Stock queries
  if (hasStockKeyword) {
    const kiranaItems = CATALOG.kirana.filter(i => i.available);
    return {
      answer: `All kirana items in stock: ${kiranaItems.map(i => `${i.name} (${i.stock} units)`).join(', ')}.`,
      grounded: 'catalog.kirana.stock',
      items: kiranaItems
    };
  }
  
  // Delivery zones and fees
  if (hasDeliveryKeyword) {
    return {
      answer: `We deliver to: ${DELIVERY_ZONES.map(z => `${z.zone} (₹${z.fee}, ${z.minTime}-${z.maxTime} mins)`).join(', ')}. Free delivery on orders ≥₹300.`,
      grounded: 'delivery_zones',
      zones: DELIVERY_ZONES
    };
  }
  
  // Cart / add intent — return structured action proposal
  if (hasCartKeyword) {
    return {
      answer: 'To add items, please use the "Add to cart" buttons on the catalog cards, or tell me the exact item name.',
      grounded: 'action_guidance',
      actionType: 'add_to_cart',
      requiresConfirmation: true
    };
  }
  
  // Unknown — honest don't-know
  return {
    answer: "I don't know the answer to that. I can help with: today's menu, veg options, prices, stock, delivery zones and fees.",
    grounded: 'unknown',
    capabilities: ['menu', 'veg_options', 'prices', 'stock', 'delivery']
  };
}
