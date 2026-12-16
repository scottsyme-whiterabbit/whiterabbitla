import { useScrollDepth } from "@/hooks/useScrollDepth";
import { Star } from "lucide-react";
import AnimatedSection from "@/components/AnimatedSection";
import { Link } from "react-router-dom";
import QuizCTA from "@/components/QuizCTA";
import audienceImg from "@/assets/event-audience.jpg";
import SEOHead from "@/components/SEOHead";
import { useBreadcrumbSchema, useSpeakableSchema } from "@/hooks/useSchemaOrg";
import threeStars from "@/assets/three-stars-gold.png";
import ServicesFooterBlock from "@/components/ServicesFooterBlock";

const reviews = [
{
  name: "Charlene F.",
  role: "Bayside Real Estate Partners Holiday Party, Manhattan Beach",
  text: "Five stars for Scott Syme of White Rabbit LA! He performed during cocktail hour at our holiday party and absolutely blew us away. From the mentalism to the card tricks, we kept looking at each other in utter amazement. He made the night so much fun. If you’re looking for a magician for your next event, book Scotty. I’d hire him again in a heartbeat!",
  rating: 5
},
{
  name: "Stephanie D.",
  role: "Bayside Real Estate Partners Holiday Party, Manhattan Beach",
  text: "Unbelievable! Scott worked our Christmas party in Manhattan Beach, the magic was incredible and blew all of our minds. I am still stumped, it was incredibly entertaining and Scott is so engaging and funny! A+++ and will be hiring for many more parties! Cannot wait to see him again!",
  rating: 5
},
{
  name: "Markos B.",
  role: "Film Studio Holiday Party, West Hollywood",
  text: "Highly Recommend Scott! He's a total professional and was the star of our corporate holiday party. He showed up on time, in a fancy tuxedo, and wowed guests the whole night (many guests continued to talk about his performance highly the next week at work). 10/10",
  rating: 5
},
{
  name: "Veronica N.",
  role: "Private Show Host, Palm Springs, CA",
  text: "Scott’s magic show did not disappoint. It was a great experience for our whole group. He engaged all members during the show. He was very professional and had great communication.",
  rating: 5
},
{
  name: "Anna O.",
  role: "Private Event Host, Holmby Hills",
  text: "Scott is absolutely incredible! I’ve hired him multiple times to perform walk-around magic at our parties, and every single time, he completely blows everyone’s minds! Our guests are always genuinely speechless, and they can’t stop talking about his tricks long after the party is over. He’s incredibly talented, engaging, and entertaining, and has a way of captivating everyone around him. He adds such a fun and unexpected element to every event and makes the experience truly unforgettable. I cannot recommend him highly enough!",
  rating: 5
},
{
  name: "Becky G.",
  role: "Wedding in Costa Mesa",
  text: "We hired Scott to perform magic for our wedding cocktail hour and it was AMAZING! He was so communicative and professional leading up to the day, and on the day of. We had such a magical experience and would book him again!! Thank you!!",
  rating: 5
},
{
  name: "Tanya R.",
  role: "Private Party, Hollywood Hills",
  text: "Absolutely incredible! such a fun experience and an amazing story teller. Must see!!",
  rating: 5
},
{
  name: "Sabrina G.",
  role: "Private Party, Hollywood Hills",
  text: "Scott was amazing!! He kept everyone on their toes and engaged!",
  rating: 5
},
{
  name: "Monique S.",
  role: "Corporate Event, Create & Cultivate",
  text: "Scott with White Rabbit was amazing!!!! It was such a fun piece of our yearly Supper Club dinner in LA! We will absolutely be having him again at the future event!! :)",
  rating: 5
},
{
  name: "Carlota L.",
  role: "Event Planner San Francisco",
  text: "I absolutely loved working with him! He was impeccable from start to finish, professional, kind, easy to work with, and incredibly talented. His performance was amazing, and it was so much fun seeing how much the guests enjoyed his magic.\n\nAs an event planner, I truly appreciate vendors I can trust to show up, be professional, and give my clients and their guests a wonderful experience. He did exactly that and more! I'm so happy I chose him for this event and I will definitely be calling him again for future events. Highly recommend!",
  rating: 5
},
{
  name: "Kaitlyn T.",
  role: "Private Event Host",
  text: "I truly cannot say enough amazing things about Scott! I hired him to surprise a group of friends with a magic show at my home, and he completely exceeded every expectation.\n\nFrom the very beginning, he was incredible to work with. He arrived early, got everything set up, talked through the surprise with me, and was so flexible in making sure we timed the reveal perfectly. I gave a little speech to my guests and introduced the surprise, and Scott came in at exactly the right moment—it could not have gone better.\n\nAnd the show itself was INCREDIBLE. He captivated everyone immediately. He was funny, engaging, personable, and so incredibly talented. You can genuinely tell how passionate he is about what he does, and that energy made the entire experience even more special.\n\nWe did a parlor-style show, and it was honestly the perfect entertainment for a party. Everyone was completely locked in from beginning to end. Since the party, literally every single person who was there has messaged me about how amazing he was—and a few of my friends who had never really been into magic before are now completely obsessed!\n\nScott made the night so memorable and gave us an experience we will be talking about for a long time. If you are considering hiring him for a party or event, DO IT. It was easily one of the best decisions I made for the entire night. I would hire him again in a heartbeat!",
  rating: 5
},
{
  name: "Joseph B.",
  role: "50th Birthday Party",
  text: "Scott met and exceeded every expectation I had for our event. It wasn't simple. We had loud music, lots of different spaces in the venue, and over a hundred people. However, Scott integrated into the event seamlessly and became the highlight. Nearly everyone I talked to mentioned how engaging Scott's work was. In fact, I had six people who planned to leave early, but stayed an additional hour and a half just because they were enjoying Scott so much.",
  rating: 5
},
{
  name: "John H.",
  role: "Wedding at The Langham Huntington Hotel, Pasadena",
  text: "Look no further if you want a magician at your next event. Scott performed at our wedding cocktail hour and the next day, he's all anyone could talk about. From card tricks to mentalism, illusions to comedic work, Scott kept our 100+ guests thoroughly entertained (not to mention mind-blown). We interviewed several magicians before landing with Scott, and we couldn't have been happier.",
  rating: 5
},
{
  name: "Farnaz F.",
  role: "40th Birthday at Gravitas Beverly Hills",
  text: "Beyond magnificent! Scott is mesmerizing and my guests were in awe the entire time. From booking him to seeing him live, I was truly blown away. I could not recommend him highly enough and will most definitely be booking him for future events. His tricks and magic are incredible!",
  rating: 5
},
{
  name: "Maddie M.",
  role: "Private Birthday Event",
  text: "Scott was so fun, personable, and entertaining! He made everyone feel welcome and included, engaging the room in his routine and even talked with people after his show. He is a skilled magician and made the night so memorable for everyone.",
  rating: 5
},
{
  name: "Meridith F.",
  role: "40th Birthday Party",
  text: "Scott performed up close magic for small groups at my 40th birthday party and was OUTSTANDING. I can't tell you how many guests told me he was the highlight of the evening and his magic/mentalism was out of this world good. I cannot recommend him enough, hire him. You will not be disappointed.",
  rating: 5
},
{
  name: "Jamie I.",
  role: "Morgan Stanley, 200-Person Corporate Event",
  text: "Scott performed at a 200-person event for us this week and the guests absolutely LOVED him and were amazed by his talents. I could not recommend him more! We can't wait to have him back.",
  rating: 5
},
{
  name: "Josh T.",
  role: "Men's Group Host",
  text: "He was fantastic to work with from the moment I reached out to him through to the night of the show when he stuck around and spoke with several members of our group well after his performance was over. Scott is warm, personable, funny, energetic and an EXCELLENT magician. I can't recommend him highly enough.",
  rating: 5
},
{
  name: "Shaahin J.",
  role: "35th Birthday Celebration",
  text: "Scott & White Rabbit made my birthday one I will never forget. The show left my friends in awe. I was getting messages for two days after from friends telling me how great it was. I highly recommend!",
  rating: 5
},
{
  name: "Grace G.",
  role: "Corporate Holiday Dinner",
  text: "My company hosted a holiday dinner last Friday, and we had the pleasure of experiencing Scott's magic show. He is incredible and had the whole room captivated.",
  rating: 5
},
{
  name: "Mohammad R.",
  role: "Private Event Guest",
  text: "Saw him at a private event and absolutely crushed it!! Jaws were hitting the floor so hard the downstairs neighbors started wondering what was going down. I would recommend him!",
  rating: 5
},
{
  name: "Mostafa A.",
  role: "Birthday Celebration",
  text: "I had the absolute pleasure of having Scott perform at my birthday celebration, and he completely stole the show!",
  rating: 5
},
{
  name: "Zara M.",
  role: "Private Party",
  text: "Scott was so amazing. He elevated our party in ways I didn't expect, and he was everyone's favorite part. Absolutely worth it.",
  rating: 5
},
{
  name: "Maya L.",
  role: "Wedding in San Marcos",
  text: "We had Scott perform at our wedding. Our guests LOVED him! Actual quotes from my guests: \"what's up?! good morning! I can't stop thinking about how great Scott the magician was.\" \"my mind was BLOWN!!\" He also performed magic for us (bride/groom) and left us curious how the tricks worked. Very smooth with sleight of hand and misdirection. Would hire him again in a heartbeat!",
  rating: 5
},
{
  name: "Andres O.",
  role: "Black Tie Event",
  text: "We had Scott perform magic for a black tie event recently. Scott absolutely did an amazing job engaging with everyone.",
  rating: 5
},
{
  name: "Taylor R.",
  role: "Corporate Holiday Party",
  text: "Scott put on an amazing show at our Holiday Christmas Party, all the guests loved him and were blown away from his tricks and magic! 2nd year in a row hiring him and he knocks it out of the park both times!",
  rating: 5
},
{
  name: "Olivia W.",
  role: "Private Party, Hollywood Hills",
  text: "Scott was amazing, kind and not only was his show insanely impressive but it was also inspiring. Thank you!!!",
  rating: 5
},
{
  name: "Tim C.",
  role: "Company Holiday Luncheon",
  text: "Scott is an amazing magician. We had him showcase his skills at a company holiday luncheon. He is a true professional.",
  rating: 5
},
{
  name: "Jose F.",
  role: "White Rabbit Show Guest",
  text: "White Rabbit is an absolute gem! The atmosphere is magical, with an ambiance that instantly transports you.",
  rating: 5
},
{
  name: "Chris R.",
  role: "Private Event",
  text: "Scott is a great entertainer that does an excellent job customizing the performance to the specific space and event.",
  rating: 5
},
{
  name: "Kenneth R.",
  role: "Private Show Guest",
  text: "Scott takes a unique and personalized approach to his craft! I don't want to give anything away so all I can say is BOOK WHITE RABBIT! You won't regret it.",
  rating: 5
},
{
  name: "Erik F.",
  role: "Private Event Guest",
  text: "Had an incredible experience at one of their events with some friends. Syme time is amazing and brings the whole crowd into his magical orbit. Highly recommend!",
  rating: 5
},
{
  name: "Kyle L.",
  role: "Private Event Host",
  text: "One of the most entertaining magicians I have seen! Had the pleasure of hiring him for a private event and was amazing.",
  rating: 5
},
{
  name: "Will C.",
  role: "Private Event",
  text: "Excellent Experience! Don't even hesitate! Scott is amazing and our guests were very impressed. Thanks again!",
  rating: 5
},
{
  name: "Gina F.",
  role: "18th Birthday Dinner",
  text: "We hired Scott to perform at my son's 18th birthday dinner, and he was absolutely fantastic! He was right on time, professional, and entertaining. What really stood out was how naturally he connected with the teenagers, he had everyone engaged, laughing, and completely amazed by his magic. He was a great addition to the celebration and made the night even more memorable. We would definitely hire him again for our next event and highly recommend him!",
  rating: 5
},
{
  name: "Jennie O.",
  role: "Private Show Guest",
  text: "Scott is a tremendously talented magician whose sleight of hand mastery is unmatched. He has a funny and charming personality that makes every moment enjoyable.",
  rating: 5
},
{
  name: "Ana A.",
  role: "Birthday Slumber Party",
  text: "Amazing! Scott came over to make some magic during my birthday slumber party with my 6 best friends. We had the best time.",
  rating: 5
},
{
  name: "Heather C.",
  role: "Show Attendee",
  text: "Absolutely amazing show! Would highly recommend! Everyone was blown away by every trick!",
  rating: 5
},
{
  name: "Selena",
  role: "Private Party Guest",
  text: "Scott was so kind the way he connects with everyone, the energy he brings, the little moments where you're just sitting there like wait… HOW?! It felt intimate and exciting at the same time. You can tell he truly loves what he does and it shows in every second of his performance. Thank you Scott!",
  rating: 5
},
{
  name: "Panda C.",
  role: "Private Party Guest",
  text: "Scott scares me in a good way. I thought I was safe in the world, and then he proved that magic is real and is around me. I now live in constant wonder and intrigue.",
  rating: 5
},
{
  name: "Craig T.",
  role: "Birthday Celebration",
  text: "Scott performed a fantastic show for my birthday. Amazing close up magic that left us all stunned. All our friends still talk about the show and what a great time they had. Highly recommend!",
  rating: 5
},
{
  name: "Miguel V.",
  role: "Company Outing",
  text: "Scott was a phenomenal addition to have at our company's outing. He kept all of us engaged from start to finish and created such a fun, energetic atmosphere. His magic was impressive, but what really stood out was how interactive and personable he was with everyone. Our team is still talking about some of the tricks he performed. If you're looking for someone who can truly entertain a crowd and make an event memorable, Scott is the perfect choice.",
  rating: 5
},
{
  name: "Weston M.",
  role: "Private Corporate Event",
  text: "Honestly one of the best magicians around. Not corny, very professional and cool. My party guests won't shut up about him.",
  rating: 5
},
{
  name: "Jacob S.",
  role: "Private Home Event",
  text: "In one word: Elevated. We had an amazing experience with Scott! We hosted an event at our home and he's the absolute best. Skilled in magic, skilled with people, and creates a luxurious and magical environment that complements literally any event. Highly recommend!",
  rating: 5
},
{
    name: "Danielle G.",
    role: "Private Party Host",
    text: "Scott is incredible. He has everyone engaged and excited throughout his show and is so talented. Would absolutely recommend booking him for your next party!",
    rating: 5
},
{
    name: "Mineh Z.",
    role: "Private Event Guest",
    text: "Scott was incredible from start to finish! I love that he brings a whole production with him and changes the ambience to make the show even more magical. Our jaws were on the floor with each trick and he did such a great job making it interactive and so entertaining the entire time. Thank you Scott for such a memorable night!!",
    rating: 5
},
{
    name: "Vanneh B.",
    role: "Bachelorette Party",
    text: "Could not recommend enough!! My friends hired Scott as a surprise for my bachelorette party and it was unbelievable. 10/10 experience.",
    rating: 5
},
{
    name: "Hannah W.",
    role: "Show Attendee",
    text: "Such an incredible show! Can't recommend enough.",
    rating: 5
},
{
    name: "Ari",
    role: "Event Guest",
    text: "Amazing amazing amazing.",
    rating: 5
},
{
    name: "Dustin A.",
    role: "After-Wedding Celebration",
    text: "Consummate professional, strong communication regarding preferences, amazing show, incredible crowd work. Basically perfect to work with. I would recommend Scott highly for your event. Thank you!",
    rating: 5
}];


const Reviews = () => {
  useScrollDepth("reviews");
  const seoTitle = "Client Reviews | White Rabbit Magic, 5-Star Rated Los Angeles Magician";
  const seoDescription = "Read 45+ five-star reviews from corporate planners, brides, and private event hosts. See why White Rabbit is LA's most trusted luxury magic entertainment.";
  useBreadcrumbSchema([{ name: "Home", path: "/" }, { name: "Reviews", path: "/reviews" }]);
  useSpeakableSchema({ name: "Client Reviews", path: "/reviews" });


  return (
    <main id="main-content" className="pt-20">
      <SEOHead title={seoTitle} description={seoDescription} canonical="/reviews" ogImage={audienceImg} />
      {/* Hero */}
      <section className="relative min-h-[50vh] flex items-end overflow-hidden">
        <div className="absolute inset-0">
          <img src={audienceImg} alt="Audience reacting to Scott Syme White Rabbit magic show at a luxury event in Los Angeles" width={1200} height={630} className="w-full h-full object-cover" fetchPriority="high" decoding="async" />
          <div className="absolute inset-0 bg-forest-dark/70" />
        </div>
        <div className="relative z-10 max-w-4xl mx-auto px-6 text-center pb-16 pt-32">
          <AnimatedSection>
            <p className="font-sans text-xs tracking-[0.3em] uppercase text-accent mb-4">Testimonials</p>
            <h1 className="font-serif text-5xl md:text-6xl lg:text-7xl text-cream mb-6">
              What They Say
            </h1>
             <p className="font-sans text-base text-cream/70 max-w-xl mx-auto">
               They came for the magic. They stayed for the feeling. Hear from guests who left feeling truly alive.
            </p>
          </AnimatedSection>
        </div>
      </section>

      {/* Branded divider */}
      <div className="flex justify-center py-8">
        <img src={threeStars} alt="" role="presentation" aria-hidden="true" width={120} height={48} className="h-12 w-auto opacity-50" />
      </div>

      {/* Reviews Grid */}
      <section className="py-28 pt-0">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {reviews.map((review, index) =>
            <AnimatedSection key={index} delay={index * 0.1}>
                <div className="bg-card border border-border p-8 h-full flex flex-col">
                  <div className="flex gap-1 mb-4">
                    {[...Array(review.rating)].map((_, i) =>
                  <Star key={i} size={16} className="fill-accent text-accent" />
                  )}
                  </div>
                  <blockquote className="font-['Ogg_Text',Georgia,serif] text-lg text-card-foreground leading-relaxed flex-grow mb-6">
                    "{review.text}"
                  </blockquote>
                  <div>
                    <p className="font-sans text-sm font-semibold text-foreground">{review.name}</p>
                    <p className="font-sans text-xs text-muted-foreground tracking-wider uppercase">{review.role}</p>
                  </div>
                </div>
              </AnimatedSection>
            )}
          </div>

          {/* Leave a Review CTA */}
          <div className="text-center mt-16 mb-4">
            <img src={threeStars} alt="" role="presentation" aria-hidden="true" width={110} height={44} className="h-11 w-auto opacity-50 mx-auto mb-6" />
            <p className="font-serif text-2xl text-foreground mb-3">Experienced the Magic?</p>
            <p className="font-sans text-sm text-muted-foreground mb-6 max-w-md mx-auto">
              Your words help others discover the wonder. We'd love to hear about your experience.
            </p>
            <a
              href="/review"
              className="inline-flex items-center gap-2 font-sans text-sm tracking-[0.2em] uppercase bg-accent text-accent-foreground px-10 py-4 hover:bg-accent/80 transition-colors"
            >
              <Star size={16} className="fill-current" />
              Leave a Google Review
            </a>
          </div>

          {/* Testimonials Disclaimer */}
          <p className="font-sans text-[10px] text-muted-foreground/40 text-center mt-12 max-w-xl mx-auto leading-relaxed">
            Individual experiences may vary. Testimonials reflect the personal opinions of verified clients and do not constitute a guarantee of similar results. All reviews are authentic and unedited.
          </p>
        </div>
      </section>

      {/* Quiz CTA */}
      <QuizCTA title="Still Wondering If Magic Is Right for You?" />

      {/* CTA */}
      <AnimatedSection>
        <section className="bg-forest-dark pt-24 pb-24 text-center mb-12">
          <div className="max-w-2xl mx-auto px-6">
            <h2 className="font-serif text-4xl text-cream mb-6">Let's Make Some Magic</h2>
            <p className="font-sans text-base text-cream/70 mb-10">
              Ready to create your own unforgettable moment?
            </p>
            <Link
              to="/contact"
              className="inline-block font-sans text-sm tracking-[0.2em] uppercase bg-accent text-accent-foreground px-10 py-4 hover:bg-accent/80 transition-colors">
              Book Now
            </Link>
          </div>
        </section>
      </AnimatedSection>

      {/* Site-wide internal-link block: all 11 service pages */}
      <ServicesFooterBlock />
    </main>);

};

export default Reviews;