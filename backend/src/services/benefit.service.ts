import { prisma } from '../config/prisma';
import { BenefitType } from '@prisma/client';

export class BenefitService {
  static async getActiveBenefits(includeCurrentAccountOnly = false, clientId?: string) {
    const now = new Date();

    return prisma.benefit.findMany({
      where: {
        isActive: true,
        isCurrentAccountOnly: includeCurrentAccountOnly ? undefined : false,
        ...(clientId ? {
          OR: [
            { applicableClientIds: { isEmpty: true } },
            { applicableClientIds: { has: clientId } },
          ],
        } : {}),
        AND: [
          { OR: [{ startDate: null }, { startDate: { lte: now } }] },
          { OR: [{ endDate: null }, { endDate: { gte: now } }] },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  static async getAllBenefits(filters: {
    type?: BenefitType;
    isActive?: boolean;
    isCurrentAccountOnly?: boolean;
    page?: number;
    limit?: number;
  }) {
    const { type, isActive, isCurrentAccountOnly, page = 1, limit = 20 } = filters;

    const where: any = {};

    if (type) where.type = type;
    if (isActive !== undefined) where.isActive = isActive;
    if (isCurrentAccountOnly !== undefined) where.isCurrentAccountOnly = isCurrentAccountOnly;

    const [benefits, total] = await Promise.all([
      prisma.benefit.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.benefit.count({ where }),
    ]);

    return {
      benefits,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  static async getBenefitById(id: string) {
    return prisma.benefit.findUnique({
      where: { id },
    });
  }

  static async createBenefit(data: {
    name: string;
    description: string;
    imageUrl?: string;
    type: BenefitType;
    value: number;
    isActive?: boolean;
    startDate?: Date;
    endDate?: Date;
    autoApply?: boolean;
    isCurrentAccountOnly?: boolean; minimumPurchase?: number; maximumDiscount?: number; paymentTermDays?: number;
    applicableCategories?: string[]; applicableBrands?: string[]; applicableProducts?: string[]; applicableClientIds?: string[];
    stackable?: boolean; priority?: number;
  }) {
    return prisma.benefit.create({ data });
  }

  static async updateBenefit(id: string, data: Partial<{
    name: string;
    description: string;
    imageUrl?: string;
    type: BenefitType;
    value: number;
    isActive: boolean;
    startDate?: Date;
    endDate?: Date;
    autoApply: boolean; isCurrentAccountOnly: boolean; minimumPurchase: number | null; maximumDiscount: number | null;
    paymentTermDays: number | null; applicableCategories: string[]; applicableBrands: string[]; applicableProducts: string[];
    applicableClientIds: string[]; stackable: boolean; priority: number;
  }>) {
    return prisma.benefit.update({
      where: { id },
      data,
    });
  }

  static async deleteBenefit(id: string) {
    return prisma.benefit.delete({ where: { id } });
  }
}