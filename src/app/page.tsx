import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { WhatsAppFloat } from "@/components/WhatsAppFloat";
import { JsonLd } from "@/components/JsonLd";
import { Hero } from "@/components/sections/Hero";
import { BarbellLoader } from "@/components/sections/BarbellLoader";
import { Programs } from "@/components/sections/Programs";
import { Facilities } from "@/components/sections/Facilities";
import { Progress } from "@/components/sections/Progress";
import { Pricing } from "@/components/sections/Pricing";
import { Trainers } from "@/components/sections/Trainers";
import { BmiCalculator } from "@/components/sections/BmiCalculator";
import { Faq } from "@/components/sections/Faq";
import { Contact } from "@/components/sections/Contact";
import { faqs, gym } from "@/data/gym";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: `${gym.name}: Unisex Gym in R.M Colony, Dindigul`,
  description:
    "Unisex gym on 80 Feet Road, Dindigul. Open 7 days, 5:30 AM to 9 PM. Every plan includes a diet plan, workout chart and weekly body check. Plans from ₹1,499.",
  path: "/",
  absoluteTitle: true,
});

const faqLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};

export default function Home() {
  return (
    <>
      <JsonLd data={faqLd} />
      <Navbar />
      <main id="main" className="home-classic">
        <Hero />
        <BarbellLoader />
        <Programs />
        <Facilities />
        <Progress />
        <Pricing />
        <Trainers />
        <BmiCalculator />
        <Faq />
        <Contact />
      </main>
      <Footer />
      <WhatsAppFloat />
    </>
  );
}
