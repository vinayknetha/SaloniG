import { Pool } from 'pg';

interface Recommendation {
  storeId: string | null;
  storeName: string;
  recommendationType: string;
  category: string;
  title: string;
  description: string;
  impactDescription: string;
  estimatedImpactPercent: number;
  estimatedImpactAmount: number;
  priority: 'high' | 'medium' | 'low';
  confidenceScore: number;
  currentValues: Record<string, any>;
  suggestedValues: Record<string, any>;
  supportingData: Record<string, any>;
}

export class InsightsEngine {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async analyze(businessId: string, storeIds: string[] | null, periodDays: number = 90): Promise<Recommendation[]> {
    const periodStart = new Date();
    periodStart.setDate(periodStart.getDate() - periodDays);

    // Get stores for this business
    const storesResult = await this.pool.query(
      `SELECT store_id, store_name FROM stores WHERE business_id = $1 AND is_active = true ${storeIds?.length ? 'AND store_id = ANY($2)' : ''}`,
      storeIds?.length ? [businessId, storeIds] : [businessId]
    );
    const stores = storesResult.rows;
    if (stores.length === 0) return [];

    const storeIdList = stores.map((s: any) => s.store_id);
    const storeNameMap: Record<string, string> = {};
    stores.forEach((s: any) => { storeNameMap[s.store_id] = s.store_name; });

    const recommendations: Recommendation[] = [];

    // Run all analysis modules
    const [priceRecs, comboRecs, discountRecs, upsellRecs, revenueRecs] = await Promise.all([
      this.analyzePricing(businessId, storeIdList, storeNameMap, periodStart),
      this.analyzeCombos(businessId, storeIdList, storeNameMap, periodStart),
      this.analyzeDiscounts(businessId, storeIdList, storeNameMap, periodStart),
      this.analyzeUpsell(businessId, storeIdList, storeNameMap, periodStart),
      this.analyzeRevenue(businessId, storeIdList, storeNameMap, periodStart),
    ]);

    recommendations.push(...priceRecs, ...comboRecs, ...discountRecs, ...upsellRecs, ...revenueRecs);
    return recommendations;
  }

  // Module 1: Price Adjustment Analyzer
  private async analyzePricing(
    businessId: string, storeIds: string[], storeNameMap: Record<string, string>, periodStart: Date
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];

    // Get service booking counts per store from service_history JSONB
    const result = await this.pool.query(`
      SELECT
        sh.store_id,
        svc.value->>'name' as service_name,
        svc.value->>'serviceId' as service_id,
        COALESCE((svc.value->>'price')::decimal, 0) as price,
        COUNT(*) as booking_count,
        SUM(COALESCE((svc.value->>'price')::decimal, 0)) as total_revenue
      FROM service_history sh,
        jsonb_array_elements(sh.services) as svc
      WHERE sh.store_id = ANY($1)
        AND sh.start_time >= $2
        AND sh.status = 'completed'
        AND sh.is_deleted = false
      GROUP BY sh.store_id, svc.value->>'name', svc.value->>'serviceId', svc.value->>'price'
      ORDER BY sh.store_id, booking_count DESC
    `, [storeIds, periodStart]);

    // Group by store
    const storeData: Record<string, Array<{
      serviceName: string; serviceId: string; price: number; bookingCount: number; totalRevenue: number;
    }>> = {};

    for (const row of result.rows) {
      if (!storeData[row.store_id]) storeData[row.store_id] = [];
      storeData[row.store_id].push({
        serviceName: row.service_name,
        serviceId: row.service_id,
        price: parseFloat(row.price),
        bookingCount: parseInt(row.booking_count),
        totalRevenue: parseFloat(row.total_revenue),
      });
    }

    for (const storeId of Object.keys(storeData)) {
      const services = storeData[storeId];
      if (services.length === 0) continue;

      const avgBookings = services.reduce((sum, s) => sum + s.bookingCount, 0) / services.length;
      const medianPrice = this.getMedian(services.map(s => s.price));

      for (const svc of services) {
        const confidence = svc.bookingCount > 50 ? 85 + Math.min(15, (svc.bookingCount - 50) / 10)
          : svc.bookingCount > 20 ? 60 + (svc.bookingCount - 20) * 0.8
          : 30 + svc.bookingCount * 1.5;

        // High demand -> price increase
        if (svc.bookingCount > avgBookings * 1.3 && svc.bookingCount >= 10) {
          const increasePercent = svc.bookingCount > avgBookings * 2 ? 15 : 10;
          const newPrice = Math.round(svc.price * (1 + increasePercent / 100));
          const impact = (newPrice - svc.price) * svc.bookingCount * 0.9;

          recommendations.push({
            storeId,
            storeName: storeNameMap[storeId],
            recommendationType: 'price_increase',
            category: 'pricing',
            title: `Increase price for "${svc.serviceName}"`,
            description: `This service has ${svc.bookingCount} bookings (${Math.round((svc.bookingCount / avgBookings - 1) * 100)}% above average). Strong demand supports a ${increasePercent}% price increase.`,
            impactDescription: `~+Rs ${Math.round(impact)} estimated additional revenue`,
            estimatedImpactPercent: increasePercent,
            estimatedImpactAmount: impact,
            priority: svc.bookingCount > avgBookings * 2 ? 'high' : 'medium',
            confidenceScore: Math.min(100, confidence),
            currentValues: { price: svc.price, serviceId: svc.serviceId, serviceName: svc.serviceName },
            suggestedValues: { price: newPrice },
            supportingData: { bookingCount: svc.bookingCount, avgBookings: Math.round(avgBookings), totalRevenue: svc.totalRevenue },
          });
        }

        // Low demand + high price -> price decrease
        if (svc.bookingCount < avgBookings * 0.1 && svc.price > medianPrice && svc.bookingCount >= 3) {
          const decreasePercent = svc.price > medianPrice * 1.5 ? 10 : 5;
          const newPrice = Math.round(svc.price * (1 - decreasePercent / 100));
          const estimatedNewBookings = svc.bookingCount * 1.5;
          const impact = (estimatedNewBookings * newPrice) - (svc.bookingCount * svc.price);

          recommendations.push({
            storeId,
            storeName: storeNameMap[storeId],
            recommendationType: 'price_decrease',
            category: 'pricing',
            title: `Consider reducing price for "${svc.serviceName}"`,
            description: `Only ${svc.bookingCount} bookings at Rs ${svc.price} (above median Rs ${medianPrice}). A ${decreasePercent}% reduction may boost demand.`,
            impactDescription: `May increase bookings by ~50%`,
            estimatedImpactPercent: -decreasePercent,
            estimatedImpactAmount: Math.max(0, impact),
            priority: 'low',
            confidenceScore: Math.min(100, confidence * 0.8),
            currentValues: { price: svc.price, serviceId: svc.serviceId, serviceName: svc.serviceName },
            suggestedValues: { price: newPrice },
            supportingData: { bookingCount: svc.bookingCount, medianPrice, totalRevenue: svc.totalRevenue },
          });
        }
      }
    }

    // Cross-store price comparison
    if (storeIds.length > 1) {
      const servicesByName: Record<string, Array<{ storeId: string; price: number; bookingCount: number }>> = {};
      for (const storeId of Object.keys(storeData)) {
        for (const svc of storeData[storeId]) {
          if (!servicesByName[svc.serviceName]) servicesByName[svc.serviceName] = [];
          servicesByName[svc.serviceName].push({ storeId, price: svc.price, bookingCount: svc.bookingCount });
        }
      }

      for (const [name, entries] of Object.entries(servicesByName)) {
        if (entries.length < 2) continue;
        const prices = entries.map(e => e.price);
        const maxPrice = Math.max(...prices);
        const minPrice = Math.min(...prices);
        if (minPrice > 0 && (maxPrice - minPrice) / minPrice > 0.3) {
          const lowStore = entries.find(e => e.price === minPrice)!;
          const highStore = entries.find(e => e.price === maxPrice)!;
          recommendations.push({
            storeId: null,
            storeName: 'All Stores',
            recommendationType: 'price_increase',
            category: 'pricing',
            title: `Price inconsistency: "${name}"`,
            description: `"${name}" is Rs ${minPrice} at ${storeNameMap[lowStore.storeId]} but Rs ${maxPrice} at ${storeNameMap[highStore.storeId]} (${Math.round((maxPrice - minPrice) / minPrice * 100)}% difference).`,
            impactDescription: `Standardize pricing across stores`,
            estimatedImpactPercent: 0,
            estimatedImpactAmount: 0,
            priority: 'medium',
            confidenceScore: 75,
            currentValues: { minPrice, maxPrice, lowStore: storeNameMap[lowStore.storeId], highStore: storeNameMap[highStore.storeId] },
            suggestedValues: { suggestedPrice: Math.round((maxPrice + minPrice) / 2) },
            supportingData: { entries: entries.map(e => ({ store: storeNameMap[e.storeId], price: e.price, bookings: e.bookingCount })) },
          });
        }
      }
    }

    return recommendations;
  }

  // Module 2: Combo/Package Suggester
  private async analyzeCombos(
    businessId: string, storeIds: string[], storeNameMap: Record<string, string>, periodStart: Date
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];

    // Find services that frequently appear together in the same session
    const result = await this.pool.query(`
      SELECT
        sh.store_id,
        a.value->>'name' as service_a,
        b.value->>'name' as service_b,
        COALESCE((a.value->>'price')::decimal, 0) as price_a,
        COALESCE((b.value->>'price')::decimal, 0) as price_b,
        COUNT(*) as co_occurrence
      FROM service_history sh,
        jsonb_array_elements(sh.services) WITH ORDINALITY as a(value, ord_a),
        jsonb_array_elements(sh.services) WITH ORDINALITY as b(value, ord_b)
      WHERE sh.store_id = ANY($1)
        AND sh.start_time >= $2
        AND sh.status = 'completed'
        AND sh.is_deleted = false
        AND a.ord_a < b.ord_b
      GROUP BY sh.store_id, a.value->>'name', b.value->>'name', a.value->>'price', b.value->>'price'
      HAVING COUNT(*) >= 5
      ORDER BY co_occurrence DESC
    `, [storeIds, periodStart]);

    for (const row of result.rows) {
      const priceA = parseFloat(row.price_a);
      const priceB = parseFloat(row.price_b);
      const combinedPrice = priceA + priceB;
      const comboPrice = Math.round(combinedPrice * 0.9);
      const savings = combinedPrice - comboPrice;
      const coOccurrence = parseInt(row.co_occurrence);
      const estimatedConversions = Math.round(coOccurrence * 0.3);
      const impact = estimatedConversions * savings;

      recommendations.push({
        storeId: row.store_id,
        storeName: storeNameMap[row.store_id],
        recommendationType: 'combo_suggestion',
        category: 'combo',
        title: `Combo: "${row.service_a}" + "${row.service_b}"`,
        description: `These services were booked together ${coOccurrence} times. Offer as a combo at Rs ${comboPrice} (save Rs ${savings}).`,
        impactDescription: `~${estimatedConversions} combo bookings, +Rs ${Math.round(impact)} incremental`,
        estimatedImpactPercent: 10,
        estimatedImpactAmount: impact,
        priority: coOccurrence >= 15 ? 'high' : coOccurrence >= 8 ? 'medium' : 'low',
        confidenceScore: Math.min(95, 50 + coOccurrence * 3),
        currentValues: { serviceA: row.service_a, priceA, serviceB: row.service_b, priceB },
        suggestedValues: { comboPrice, savings, comboName: `${row.service_a} + ${row.service_b} Combo` },
        supportingData: { coOccurrence, estimatedConversions },
      });
    }

    return recommendations;
  }

  // Module 3: Discount Strategy Analyzer
  private async analyzeDiscounts(
    businessId: string, storeIds: string[], storeNameMap: Record<string, string>, periodStart: Date
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];

    // Revenue by day of week
    const dowResult = await this.pool.query(`
      SELECT
        sh.store_id,
        EXTRACT(DOW FROM sh.start_time) as day_of_week,
        COUNT(*) as session_count,
        SUM(sh.total_amount) as revenue
      FROM service_history sh
      WHERE sh.store_id = ANY($1)
        AND sh.start_time >= $2
        AND sh.status = 'completed'
        AND sh.is_deleted = false
      GROUP BY sh.store_id, EXTRACT(DOW FROM sh.start_time)
      ORDER BY sh.store_id, revenue ASC
    `, [storeIds, periodStart]);

    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    // Group by store
    const storeDow: Record<string, Array<{ dow: number; sessions: number; revenue: number }>> = {};
    for (const row of dowResult.rows) {
      if (!storeDow[row.store_id]) storeDow[row.store_id] = [];
      storeDow[row.store_id].push({
        dow: parseInt(row.day_of_week),
        sessions: parseInt(row.session_count),
        revenue: parseFloat(row.revenue),
      });
    }

    for (const storeId of Object.keys(storeDow)) {
      const days = storeDow[storeId];
      if (days.length < 3) continue;

      const avgRevenue = days.reduce((s, d) => s + d.revenue, 0) / days.length;
      const slowDays = days.filter(d => d.revenue < avgRevenue * 0.6);

      for (const slowDay of slowDays) {
        const discount = slowDay.revenue < avgRevenue * 0.3 ? 30 : 20;
        const potentialLift = slowDay.revenue * (discount / 100) * 2;

        recommendations.push({
          storeId,
          storeName: storeNameMap[storeId],
          recommendationType: 'discount_strategy',
          category: 'discount',
          title: `"${dayNames[slowDay.dow]} Special" discount`,
          description: `${dayNames[slowDay.dow]} generates only Rs ${Math.round(slowDay.revenue)} (${Math.round((1 - slowDay.revenue / avgRevenue) * 100)}% below average). Offer ${discount}% off to boost traffic.`,
          impactDescription: `Could increase ${dayNames[slowDay.dow]} revenue by ~Rs ${Math.round(potentialLift)}`,
          estimatedImpactPercent: discount,
          estimatedImpactAmount: potentialLift,
          priority: slowDay.revenue < avgRevenue * 0.3 ? 'high' : 'medium',
          confidenceScore: 70,
          currentValues: { dayOfWeek: slowDay.dow, dayName: dayNames[slowDay.dow], currentRevenue: Math.round(slowDay.revenue), sessions: slowDay.sessions },
          suggestedValues: { discountPercent: discount },
          supportingData: { avgRevenue: Math.round(avgRevenue), allDays: days.map(d => ({ day: dayNames[d.dow], revenue: Math.round(d.revenue), sessions: d.sessions })) },
        });
      }
    }

    // Check gender distribution for ladies day recommendation
    const genderResult = await this.pool.query(`
      SELECT
        sh.store_id,
        svc.value->>'name' as service_name,
        COUNT(*) as cnt
      FROM service_history sh,
        jsonb_array_elements(sh.services) as svc
      WHERE sh.store_id = ANY($1)
        AND sh.start_time >= $2
        AND sh.status = 'completed'
        AND sh.is_deleted = false
      GROUP BY sh.store_id, svc.value->>'name'
    `, [storeIds, periodStart]);

    // Check if female-oriented services are underrepresented
    const femaleKeywords = ['facial', 'wax', 'threading', 'mehendi', 'mehndi', 'pedicure', 'manicure', 'bridal', 'ladies'];
    for (const storeId of storeIds) {
      const storeServices = genderResult.rows.filter(r => r.store_id === storeId);
      const totalBookings = storeServices.reduce((s, r) => s + parseInt(r.cnt), 0);
      if (totalBookings < 20) continue;

      const femaleBookings = storeServices
        .filter(r => femaleKeywords.some(kw => r.service_name?.toLowerCase().includes(kw)))
        .reduce((s, r) => s + parseInt(r.cnt), 0);

      const femaleRatio = femaleBookings / totalBookings;
      if (femaleRatio < 0.15 && femaleBookings > 0) {
        recommendations.push({
          storeId,
          storeName: storeNameMap[storeId],
          recommendationType: 'discount_strategy',
          category: 'discount',
          title: `"Ladies Day" promotion`,
          description: `Female-oriented services are only ${Math.round(femaleRatio * 100)}% of bookings. A weekly "Ladies Day" with 25% off could tap into this underserved segment.`,
          impactDescription: `Could attract new female clientele and increase bookings by 15-20%`,
          estimatedImpactPercent: 15,
          estimatedImpactAmount: totalBookings * 0.15 * 200,
          priority: 'medium',
          confidenceScore: 60,
          currentValues: { femaleRatio: Math.round(femaleRatio * 100), femaleBookings, totalBookings },
          suggestedValues: { discountPercent: 25, dayRecommendation: 'Slowest day of the week' },
          supportingData: {},
        });
      }
    }

    // Check loyalty settings
    const loyaltyResult = await this.pool.query(
      `SELECT is_enabled, reminder_enabled FROM loyalty_settings WHERE business_id = $1`,
      [businessId]
    );
    if (loyaltyResult.rows.length > 0) {
      const loyalty = loyaltyResult.rows[0];
      if (!loyalty.reminder_enabled && loyalty.is_enabled) {
        recommendations.push({
          storeId: null,
          storeName: 'All Stores',
          recommendationType: 'discount_strategy',
          category: 'discount',
          title: `Enable loyalty point reminders`,
          description: `Loyalty program is active but reminders are disabled. Enabling reminders can increase repeat visits by 10-15%.`,
          impactDescription: `+10-15% repeat visit rate`,
          estimatedImpactPercent: 12,
          estimatedImpactAmount: 0,
          priority: 'medium',
          confidenceScore: 80,
          currentValues: { reminderEnabled: false },
          suggestedValues: { reminderEnabled: true },
          supportingData: {},
        });
      }
    }

    return recommendations;
  }

  // Module 4: Upsell Opportunity Finder
  private async analyzeUpsell(
    businessId: string, storeIds: string[], storeNameMap: Record<string, string>, periodStart: Date
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];

    // Find low-booking services per store and pair with high-booking ones
    const result = await this.pool.query(`
      SELECT
        sh.store_id,
        svc.value->>'name' as service_name,
        svc.value->>'serviceId' as service_id,
        COALESCE((svc.value->>'price')::decimal, 0) as price,
        COUNT(*) as booking_count
      FROM service_history sh,
        jsonb_array_elements(sh.services) as svc
      WHERE sh.store_id = ANY($1)
        AND sh.start_time >= $2
        AND sh.status = 'completed'
        AND sh.is_deleted = false
      GROUP BY sh.store_id, svc.value->>'name', svc.value->>'serviceId', svc.value->>'price'
      ORDER BY sh.store_id, booking_count DESC
    `, [storeIds, periodStart]);

    const storeServices: Record<string, Array<{ name: string; id: string; price: number; count: number }>> = {};
    for (const row of result.rows) {
      if (!storeServices[row.store_id]) storeServices[row.store_id] = [];
      storeServices[row.store_id].push({
        name: row.service_name,
        id: row.service_id,
        price: parseFloat(row.price),
        count: parseInt(row.booking_count),
      });
    }

    for (const storeId of Object.keys(storeServices)) {
      const services = storeServices[storeId];
      if (services.length < 3) continue;

      const highVolume = services.filter(s => s.count >= 10).slice(0, 5);
      const lowVolume = services.filter(s => s.count > 0 && s.count < 5 && s.price > 0);

      for (const low of lowVolume.slice(0, 3)) {
        const bestPair = highVolume[0];
        if (!bestPair) continue;

        const addonPrice = Math.round(low.price * 0.8);
        const estimatedUpsells = Math.round(bestPair.count * 0.1);
        const impact = estimatedUpsells * addonPrice;

        recommendations.push({
          storeId,
          storeName: storeNameMap[storeId],
          recommendationType: 'upsell',
          category: 'upsell',
          title: `Upsell "${low.name}" with "${bestPair.name}"`,
          description: `"${low.name}" has only ${low.count} bookings. Pair it as an add-on with "${bestPair.name}" (${bestPair.count} bookings) at Rs ${addonPrice}.`,
          impactDescription: `~${estimatedUpsells} add-on sales, +Rs ${Math.round(impact)} revenue`,
          estimatedImpactPercent: 0,
          estimatedImpactAmount: impact,
          priority: impact > 5000 ? 'high' : impact > 1000 ? 'medium' : 'low',
          confidenceScore: 55,
          currentValues: { serviceName: low.name, currentBookings: low.count, currentPrice: low.price },
          suggestedValues: { addonPrice, pairWith: bestPair.name },
          supportingData: { topService: bestPair.name, topServiceBookings: bestPair.count },
        });
      }
    }

    return recommendations;
  }

  // Module 5: Revenue Optimization (Cross-Store)
  private async analyzeRevenue(
    businessId: string, storeIds: string[], storeNameMap: Record<string, string>, periodStart: Date
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];
    if (storeIds.length < 2) return recommendations;

    // Compare avg ticket across stores
    const ticketResult = await this.pool.query(`
      SELECT
        store_id,
        COUNT(*) as total_sessions,
        ROUND(AVG(total_amount), 2) as avg_ticket,
        SUM(total_amount) as total_revenue
      FROM service_history
      WHERE store_id = ANY($1)
        AND start_time >= $2
        AND status = 'completed'
        AND is_deleted = false
      GROUP BY store_id
    `, [storeIds, periodStart]);

    if (ticketResult.rows.length < 2) return recommendations;

    const storeStats = ticketResult.rows.map((r: any) => ({
      storeId: r.store_id,
      storeName: storeNameMap[r.store_id],
      sessions: parseInt(r.total_sessions),
      avgTicket: parseFloat(r.avg_ticket),
      totalRevenue: parseFloat(r.total_revenue),
    }));

    const overallAvgTicket = storeStats.reduce((s, st) => s + st.avgTicket, 0) / storeStats.length;

    for (const store of storeStats) {
      // High volume but low avg ticket -> upsell focus
      const avgSessions = storeStats.reduce((s, st) => s + st.sessions, 0) / storeStats.length;
      if (store.sessions > avgSessions && store.avgTicket < overallAvgTicket * 0.7) {
        const gap = overallAvgTicket - store.avgTicket;
        const impact = gap * store.sessions * 0.3;

        recommendations.push({
          storeId: store.storeId,
          storeName: store.storeName,
          recommendationType: 'revenue_optimization',
          category: 'revenue',
          title: `Boost avg ticket at ${store.storeName}`,
          description: `Avg ticket Rs ${Math.round(store.avgTicket)} is ${Math.round((1 - store.avgTicket / overallAvgTicket) * 100)}% below network average (Rs ${Math.round(overallAvgTicket)}). Focus on upselling premium services.`,
          impactDescription: `Closing the gap could add ~Rs ${Math.round(impact)} in revenue`,
          estimatedImpactPercent: Math.round((gap / store.avgTicket) * 100 * 0.3),
          estimatedImpactAmount: impact,
          priority: 'high',
          confidenceScore: 80,
          currentValues: { avgTicket: Math.round(store.avgTicket), sessions: store.sessions },
          suggestedValues: { targetAvgTicket: Math.round(overallAvgTicket) },
          supportingData: { overallAvgTicket: Math.round(overallAvgTicket), allStores: storeStats.map(s => ({ name: s.storeName, avgTicket: Math.round(s.avgTicket), sessions: s.sessions })) },
        });
      }

      // Low volume -> promotional campaign
      if (store.sessions < avgSessions * 0.5 && store.sessions > 0) {
        recommendations.push({
          storeId: store.storeId,
          storeName: store.storeName,
          recommendationType: 'revenue_optimization',
          category: 'revenue',
          title: `Promotional campaign for ${store.storeName}`,
          description: `Only ${store.sessions} sessions (${Math.round((1 - store.sessions / avgSessions) * 100)}% below network average). Consider a promotional campaign to drive traffic.`,
          impactDescription: `Target: increase sessions by 30-50%`,
          estimatedImpactPercent: 30,
          estimatedImpactAmount: store.avgTicket * store.sessions * 0.3,
          priority: 'medium',
          confidenceScore: 65,
          currentValues: { sessions: store.sessions, totalRevenue: Math.round(store.totalRevenue) },
          suggestedValues: { targetSessions: Math.round(avgSessions) },
          supportingData: { avgSessions: Math.round(avgSessions) },
        });
      }
    }

    return recommendations;
  }

  private getMedian(arr: number[]): number {
    const sorted = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }
}
