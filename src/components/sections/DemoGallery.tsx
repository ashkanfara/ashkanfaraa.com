import styles from '@/app/consulting.module.css'

const demos = [
  { title: 'Barbershop', detail: 'A dramatic, scroll-led website concept.', video: '/demos/barbershop-web-concept.mp4', poster: '/demos/barbershop-web-concept-poster.jpg' },
  { title: 'Restaurant', detail: 'An immersive website concept for hospitality.', video: '/demos/restaurant-web-concept.mp4', poster: '/demos/restaurant-web-concept-poster.jpg' },
  { title: 'Retail', detail: 'A visual website concept for a product brand.', video: '/demos/retail-web-concept.mp4', poster: '/demos/retail-web-concept-poster.jpg' },
]

export function DemoGallery() {
  return (
    <section id="demos" className={styles.demoGallery} aria-labelledby="demos-title">
      <div className={styles.demoHeader}>
        <div>
          <p className={styles.eyebrow}>Interactive concept demos</p>
          <h2 id="demos-title">See what a website can feel like.</h2>
        </div>
        <p>Play each preview here. These are visual concepts, not client case studies.</p>
      </div>
      <div className={styles.demoGrid}>
        {demos.map((demo) => (
          <article className={styles.demoCard} key={demo.title}>
            <div className={styles.demoMedia}>
              <video
                className={styles.demoVideo}
                controls
                playsInline
                preload="none"
                poster={demo.poster}
                aria-label={`${demo.title} website concept video`}
              >
                <source src={demo.video} type="video/mp4" />
                Your browser does not support embedded videos.
              </video>
            </div>
            <div className={styles.demoCaption}>
              <strong>{demo.title}</strong>
              <span>{demo.detail}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
