/**
 * Pricing plan definitions for OYUM.AI.
 *
 * PLANS_MAP — O(1) lookup by plan id string.
 * plans     — ordered array for rendering pricing cards.
 *
 * Yearly price = monthly × 10  (≈ 2 months free).
 */

export const PLANS_MAP = {
    free    : { id: 'free',     monthlyPrice: 0,  yearlyPrice: 0,   credits: 25  },
    premium : { id: 'premium',  monthlyPrice: 7,  yearlyPrice: 58,  credits: 125 },
    ultimate: { id: 'ultimate', monthlyPrice: 12, yearlyPrice: 100, credits: 250 },
};

export const plans = [
    {
        id          : 'free',
        name        : 'Free',
        price       : '$0',        // legacy display field, kept for compatibility
        tone        : 'neutral',
        monthlyPrice: 0,
        yearlyPrice : 0,
        credits     : 25,
        features    : [
            '25 starter tokens',
            'Community gallery access',
            'Standard generation queue',
        ],
    },
    {
        id          : 'premium',
        name        : 'Premium',
        price       : '$7',
        tone        : 'premium',
        badge       : 'Best Offer',
        monthlyPrice: 7,
        yearlyPrice : 58,
        credits     : 125,
        features    : [
            '125 monthly tokens',
            'Private generations',
            'Priority queue',
        ],
    },
    {
        id          : 'ultimate',
        name        : 'Ultimate',
        price       : '$12',
        tone        : 'ultimate',
        monthlyPrice: 12,
        yearlyPrice : 100,
        credits     : 250,
        features    : [
            '250 monthly tokens',
            'Commercial exports',
            'Advanced style controls',
        ],
    },
];
