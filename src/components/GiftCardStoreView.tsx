import React, { useState } from 'react';
import { usePlatform } from '../context/PlatformContext';
import { GiftCardStoreSection, type CartItem } from './GiftCardStoreSection';

export const GiftCardStoreView: React.FC = () => {
  const { courses } = usePlatform();
  const publishedCourses = courses.filter((c) => c.published);
  const [giftCart, setGiftCart] = useState<CartItem[]>([]);
  const [giftCartOpen, setGiftCartOpen] = useState(false);

  return (
    <GiftCardStoreSection
      courses={publishedCourses}
      cart={giftCart}
      onCartChange={setGiftCart}
      cartOpen={giftCartOpen}
      onCartOpenChange={setGiftCartOpen}
    />
  );
};
