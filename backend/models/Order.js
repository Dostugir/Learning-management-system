/**
 * ============================================================
 * SmartLearn LMS - Order / Transaction Model
 * ============================================================
 * 
 * Supports the realistic commercial business model of the LMS:
 * - Course purchases (Free, Paid, or Discounted)
 * - Payment gateways (Credit Card, bKash, Nagad, Stripe)
 * - Instructor revenue share tracking (e.g., 80% instructor / 20% platform)
 * 
 * @module models/Order
 */

const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    /** The student making the purchase */
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    /** The purchased course */
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },

    /** The course instructor receiving revenue share */
    instructor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    /** Unique transaction identifier */
    transactionId: {
      type: String,
      required: true,
      unique: true,
    },

    /** Purchase amount in USD / BDT */
    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    /** Instructor earnings (80% by default) */
    instructorEarnings: {
      type: Number,
      default: 0,
    },

    /** Platform commission (20% by default) */
    platformFee: {
      type: Number,
      default: 0,
    },

    /** Payment method: card, bkash, nagad, stripe, free */
    paymentMethod: {
      type: String,
      enum: ['card', 'bkash', 'nagad', 'stripe', 'free'],
      default: 'card',
    },

    /** Transaction status */
    status: {
      type: String,
      enum: ['completed', 'pending', 'failed', 'refunded'],
      default: 'completed',
    },

    /** Purchase timestamp */
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Order', orderSchema);
