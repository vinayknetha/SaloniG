import { PoolClient } from 'pg';

interface ServiceDef {
  categoryCode: string;
  categoryName: string;
  serviceCode: string;
  serviceName: string;
  description: string;
  duration: number;
  price: number;
  gender: string;
}

const SALON_SERVICES: ServiceDef[] = [
  // Hair
  { categoryCode: 'HAIR', categoryName: 'Hair', serviceCode: 'HAIR-001', serviceName: 'Haircut - Women', description: 'Professional women\'s haircut with styling', duration: 45, price: 500, gender: 'female' },
  { categoryCode: 'HAIR', categoryName: 'Hair', serviceCode: 'HAIR-002', serviceName: 'Haircut - Men', description: 'Classic men\'s haircut', duration: 30, price: 300, gender: 'male' },
  { categoryCode: 'HAIR', categoryName: 'Hair', serviceCode: 'HAIR-003', serviceName: 'Hair Color', description: 'Full head single color application', duration: 90, price: 2000, gender: 'unisex' },
  { categoryCode: 'HAIR', categoryName: 'Hair', serviceCode: 'HAIR-004', serviceName: 'Hair Spa', description: 'Deep conditioning hair spa with head massage', duration: 60, price: 1500, gender: 'unisex' },
  { categoryCode: 'HAIR', categoryName: 'Hair', serviceCode: 'HAIR-005', serviceName: 'Blow Dry & Styling', description: 'Shampoo, blow dry and styling', duration: 30, price: 400, gender: 'unisex' },
  // Skin
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-001', serviceName: 'Facial - Basic', description: 'Cleansing facial with basic skincare', duration: 45, price: 800, gender: 'unisex' },
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-002', serviceName: 'Facial - Premium', description: 'Premium deep cleansing facial', duration: 60, price: 1500, gender: 'unisex' },
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-003', serviceName: 'Cleanup', description: 'Face cleanup with extraction', duration: 30, price: 500, gender: 'unisex' },
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-004', serviceName: 'Eyebrow Threading', description: 'Precise eyebrow shaping', duration: 10, price: 50, gender: 'unisex' },
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-005', serviceName: 'Upper Lip Threading', description: 'Upper lip hair removal', duration: 5, price: 30, gender: 'female' },
  // Nails
  { categoryCode: 'NAILS', categoryName: 'Nails', serviceCode: 'NAIL-001', serviceName: 'Manicure', description: 'Classic manicure with nail shaping', duration: 30, price: 400, gender: 'unisex' },
  { categoryCode: 'NAILS', categoryName: 'Nails', serviceCode: 'NAIL-002', serviceName: 'Pedicure', description: 'Classic pedicure with foot care', duration: 45, price: 500, gender: 'unisex' },
  // Waxing
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'WAX-001', serviceName: 'Waxing - Full Arms', description: 'Full arm waxing service', duration: 30, price: 300, gender: 'unisex' },
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'WAX-002', serviceName: 'Waxing - Full Legs', description: 'Full leg waxing service', duration: 45, price: 500, gender: 'unisex' },
];

const BARBERSHOP_SERVICES: ServiceDef[] = [
  // Hair
  { categoryCode: 'HAIR', categoryName: 'Hair', serviceCode: 'HAIR-001', serviceName: 'Men\'s Haircut', description: 'Classic men\'s haircut with styling', duration: 30, price: 250, gender: 'male' },
  { categoryCode: 'HAIR', categoryName: 'Hair', serviceCode: 'HAIR-002', serviceName: 'Kids Haircut', description: 'Haircut for children under 12', duration: 20, price: 150, gender: 'unisex' },
  { categoryCode: 'HAIR', categoryName: 'Hair', serviceCode: 'HAIR-003', serviceName: 'Hair Color', description: 'Men\'s hair coloring', duration: 60, price: 800, gender: 'male' },
  { categoryCode: 'HAIR', categoryName: 'Hair', serviceCode: 'HAIR-004', serviceName: 'Hair Wash & Style', description: 'Shampoo and styling', duration: 20, price: 200, gender: 'male' },
  // Grooming
  { categoryCode: 'GROOMING', categoryName: 'Grooming', serviceCode: 'GROOM-001', serviceName: 'Beard Trim', description: 'Professional beard trimming and shaping', duration: 15, price: 100, gender: 'male' },
  { categoryCode: 'GROOMING', categoryName: 'Grooming', serviceCode: 'GROOM-002', serviceName: 'Clean Shave', description: 'Traditional hot towel clean shave', duration: 20, price: 150, gender: 'male' },
  { categoryCode: 'GROOMING', categoryName: 'Grooming', serviceCode: 'GROOM-003', serviceName: 'Beard Color', description: 'Beard coloring to cover grey', duration: 30, price: 300, gender: 'male' },
  { categoryCode: 'GROOMING', categoryName: 'Grooming', serviceCode: 'GROOM-004', serviceName: 'Haircut + Beard Combo', description: 'Men\'s haircut with beard trim', duration: 45, price: 300, gender: 'male' },
  // Massage
  { categoryCode: 'MASSAGE', categoryName: 'Massage', serviceCode: 'MASS-001', serviceName: 'Head Massage', description: 'Relaxing scalp and head massage', duration: 15, price: 150, gender: 'male' },
  { categoryCode: 'MASSAGE', categoryName: 'Massage', serviceCode: 'MASS-002', serviceName: 'Face Massage', description: 'Refreshing face massage', duration: 15, price: 100, gender: 'male' },
  // Skin
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-001', serviceName: 'Facial - Men', description: 'Men\'s deep cleansing facial', duration: 30, price: 500, gender: 'male' },
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-002', serviceName: 'Detan Pack', description: 'Sun tan removal face pack', duration: 20, price: 300, gender: 'male' },
];

const SPA_SERVICES: ServiceDef[] = [
  // Massage
  { categoryCode: 'MASSAGE', categoryName: 'Massage', serviceCode: 'MASS-001', serviceName: 'Swedish Massage', description: 'Full body relaxation massage', duration: 60, price: 2000, gender: 'unisex' },
  { categoryCode: 'MASSAGE', categoryName: 'Massage', serviceCode: 'MASS-002', serviceName: 'Deep Tissue Massage', description: 'Therapeutic deep tissue massage', duration: 60, price: 2500, gender: 'unisex' },
  { categoryCode: 'MASSAGE', categoryName: 'Massage', serviceCode: 'MASS-003', serviceName: 'Head & Shoulder Massage', description: 'Tension relief head and shoulder massage', duration: 30, price: 800, gender: 'unisex' },
  { categoryCode: 'MASSAGE', categoryName: 'Massage', serviceCode: 'MASS-004', serviceName: 'Foot Reflexology', description: 'Therapeutic foot massage', duration: 30, price: 800, gender: 'unisex' },
  { categoryCode: 'MASSAGE', categoryName: 'Massage', serviceCode: 'MASS-005', serviceName: 'Aromatherapy Massage', description: 'Massage with essential oils', duration: 75, price: 3000, gender: 'unisex' },
  // Skin
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-001', serviceName: 'Classic Facial', description: 'Hydrating and cleansing facial', duration: 45, price: 1200, gender: 'unisex' },
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-002', serviceName: 'Anti-Aging Facial', description: 'Premium anti-aging treatment', duration: 60, price: 2000, gender: 'unisex' },
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-003', serviceName: 'Body Scrub', description: 'Full body exfoliation scrub', duration: 45, price: 1500, gender: 'unisex' },
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-004', serviceName: 'Body Wrap', description: 'Detoxifying body wrap', duration: 60, price: 2000, gender: 'unisex' },
  // Nails
  { categoryCode: 'NAILS', categoryName: 'Nails', serviceCode: 'NAIL-001', serviceName: 'Spa Manicure', description: 'Luxury manicure with hand massage', duration: 45, price: 800, gender: 'unisex' },
  { categoryCode: 'NAILS', categoryName: 'Nails', serviceCode: 'NAIL-002', serviceName: 'Spa Pedicure', description: 'Luxury pedicure with foot massage', duration: 60, price: 1000, gender: 'unisex' },
  // Hair
  { categoryCode: 'HAIR', categoryName: 'Hair', serviceCode: 'HAIR-001', serviceName: 'Hair Spa Treatment', description: 'Deep conditioning hair spa', duration: 60, price: 1500, gender: 'unisex' },
];

const BEAUTY_PARLOUR_SERVICES: ServiceDef[] = [
  // Hair
  { categoryCode: 'HAIR', categoryName: 'Hair', serviceCode: 'HAIR-001', serviceName: 'Haircut - Women', description: 'Women\'s haircut with styling', duration: 45, price: 400, gender: 'female' },
  { categoryCode: 'HAIR', categoryName: 'Hair', serviceCode: 'HAIR-002', serviceName: 'Hair Color', description: 'Full head hair color', duration: 90, price: 1500, gender: 'female' },
  { categoryCode: 'HAIR', categoryName: 'Hair', serviceCode: 'HAIR-003', serviceName: 'Hair Spa', description: 'Deep conditioning hair treatment', duration: 60, price: 1000, gender: 'female' },
  { categoryCode: 'HAIR', categoryName: 'Hair', serviceCode: 'HAIR-004', serviceName: 'Blow Dry & Styling', description: 'Shampoo, blow dry and styling', duration: 30, price: 300, gender: 'female' },
  // Skin
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-001', serviceName: 'Facial - Basic', description: 'Basic cleansing facial', duration: 45, price: 600, gender: 'female' },
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-002', serviceName: 'Facial - Gold', description: 'Premium gold facial', duration: 60, price: 1200, gender: 'female' },
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-003', serviceName: 'Cleanup', description: 'Face cleanup with extraction', duration: 30, price: 400, gender: 'female' },
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-004', serviceName: 'Eyebrow Threading', description: 'Precise eyebrow shaping', duration: 10, price: 40, gender: 'female' },
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-005', serviceName: 'Upper Lip Threading', description: 'Upper lip hair removal', duration: 5, price: 20, gender: 'female' },
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'SKIN-006', serviceName: 'Full Face Threading', description: 'Complete facial threading', duration: 20, price: 100, gender: 'female' },
  // Waxing
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'WAX-001', serviceName: 'Waxing - Full Arms', description: 'Full arm waxing', duration: 30, price: 250, gender: 'female' },
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'WAX-002', serviceName: 'Waxing - Full Legs', description: 'Full leg waxing', duration: 45, price: 400, gender: 'female' },
  { categoryCode: 'SKIN', categoryName: 'Skin & Facial', serviceCode: 'WAX-003', serviceName: 'Waxing - Underarms', description: 'Underarm waxing', duration: 10, price: 100, gender: 'female' },
  // Nails
  { categoryCode: 'NAILS', categoryName: 'Nails', serviceCode: 'NAIL-001', serviceName: 'Manicure', description: 'Classic manicure with nail shaping', duration: 30, price: 300, gender: 'female' },
  { categoryCode: 'NAILS', categoryName: 'Nails', serviceCode: 'NAIL-002', serviceName: 'Pedicure', description: 'Classic pedicure with foot care', duration: 45, price: 400, gender: 'female' },
  // Bridal
  { categoryCode: 'BRIDAL', categoryName: 'Bridal', serviceCode: 'BRIDAL-001', serviceName: 'Bridal Makeup', description: 'Complete bridal makeup', duration: 120, price: 5000, gender: 'female' },
  { categoryCode: 'BRIDAL', categoryName: 'Bridal', serviceCode: 'BRIDAL-002', serviceName: 'Party Makeup', description: 'Party and event makeup', duration: 60, price: 2000, gender: 'female' },
];

const SERVICE_MAP: Record<string, ServiceDef[]> = {
  salon: SALON_SERVICES,
  barbershop: BARBERSHOP_SERVICES,
  spa: SPA_SERVICES,
  beauty_parlor: BEAUTY_PARLOUR_SERVICES,
  beauty_parlour: BEAUTY_PARLOUR_SERVICES,
};

// Well-known global category UUIDs from migration 017
const GLOBAL_CATEGORY_IDS: Record<string, string> = {
  HAIR: 'ca100001-0000-0000-0000-000000000001',
  COLOR: 'ca100002-0000-0000-0000-000000000002',
  NAILS: 'ca100003-0000-0000-0000-000000000003',
  SKIN: 'ca100004-0000-0000-0000-000000000004',
  MASSAGE: 'ca100005-0000-0000-0000-000000000005',
  GROOMING: 'ca100006-0000-0000-0000-000000000006',
  BRIDAL: 'ca100007-0000-0000-0000-000000000007',
  OTHER: 'ca100008-0000-0000-0000-000000000008',
};

/**
 * Seed default services for a new business based on industry type.
 * Creates business-specific categories as needed, then inserts services
 * and links them to the store via store_services.
 */
export async function seedDefaultServices(
  client: PoolClient,
  businessId: string,
  storeId: string,
  industryType: string
): Promise<void> {
  const services = SERVICE_MAP[industryType] || SERVICE_MAP['salon'];

  // Collect unique categories needed
  const neededCategories = new Map<string, string>();
  for (const svc of services) {
    neededCategories.set(svc.categoryCode, svc.categoryName);
  }

  // Resolve category IDs: try global first, then create business-specific
  const categoryIdMap: Record<string, string> = {};
  for (const [code, name] of neededCategories) {
    // Check if global category exists
    const globalId = GLOBAL_CATEGORY_IDS[code];
    if (globalId) {
      const exists = await client.query(
        'SELECT category_id FROM service_categories WHERE category_id = $1', [globalId]
      );
      if (exists.rows.length > 0) {
        categoryIdMap[code] = globalId;
        continue;
      }
    }
    // Check if business-specific category already exists
    const bizCat = await client.query(
      'SELECT category_id FROM service_categories WHERE business_id = $1 AND category_code = $2',
      [businessId, code]
    );
    if (bizCat.rows.length > 0) {
      categoryIdMap[code] = bizCat.rows[0].category_id;
    } else {
      // Create business-specific category
      const newCat = await client.query(
        `INSERT INTO service_categories (business_id, category_code, category_name, display_order)
         VALUES ($1, $2, $3, $4) RETURNING category_id`,
        [businessId, code, name, Array.from(neededCategories.keys()).indexOf(code) + 1]
      );
      categoryIdMap[code] = newCat.rows[0].category_id;
    }
  }

  // Insert services
  for (let i = 0; i < services.length; i++) {
    const svc = services[i];
    const categoryId = categoryIdMap[svc.categoryCode];
    const serviceCode = `${svc.serviceCode}-${Date.now()}-${i}`;

    const svcResult = await client.query(`
      INSERT INTO services (
        business_id, category_id, service_code, service_name, service_description,
        base_price, duration_minutes, gender_applicable, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active')
      RETURNING service_id
    `, [
      businessId,
      categoryId,
      serviceCode,
      svc.serviceName,
      svc.description,
      svc.price,
      svc.duration,
      svc.gender
    ]);

    const serviceId = svcResult.rows[0].service_id;

    // Link to store
    await client.query(`
      INSERT INTO store_services (store_id, service_id, is_available, display_order)
      VALUES ($1, $2, TRUE, $3)
      ON CONFLICT (store_id, service_id) DO NOTHING
    `, [storeId, serviceId, i + 1]);
  }
}
