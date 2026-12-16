import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IServiceCategory {
  slug: string;
  name: string;
  description: string;
  basePriceInr: number;
  minPriceInr: number;
  maxPriceInr: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ServiceCategoryDocument extends IServiceCategory, Document {}

const serviceCategorySchema = new Schema<ServiceCategoryDocument>(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    basePriceInr: {
      type: Number,
      required: true,
      min: 0,
    },
    minPriceInr: {
      type: Number,
      required: true,
      min: 0,
    },
    maxPriceInr: {
      type: Number,
      required: true,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
  },
  {
    collection: 'servicecategories',
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

serviceCategorySchema.index({ isActive: 1 });

export const ServiceCategoryModel: Model<ServiceCategoryDocument> =
  mongoose.models.ServiceCategory ||
  mongoose.model<ServiceCategoryDocument>('ServiceCategory', serviceCategorySchema);
