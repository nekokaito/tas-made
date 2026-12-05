import WelcomeCrew from "@/components/home/welcome-crew";
import CrochetCounter from "@/components/home/CrochetCounter";
import StorefrontStory from "@/components/home/storefront-story";
import ReelStory from "@/components/home/reel-story";
import ReviewsSection from "@/components/home/reviews-section";
import NewArrivals from "@/components/home/new-arrivals";
import styles from "@/components/home/home.module.css";
import StoreCollections from "@/components/home/store-collections";

export default function Home() {
  return (
    <main id="top" className={styles.home}>
      <WelcomeCrew />
      <StoreCollections />
      <div id="arrivals">
        <NewArrivals />
      </div>

      <ReelStory />
      <div id="reviews">
        <ReviewsSection />
      </div>
      <section
        id="story"
        className={styles.storefrontSection}
        aria-label="The Tas Made story"
      >
        <StorefrontStory />
        <CrochetCounter />
      </section>
    </main>
  );
}
