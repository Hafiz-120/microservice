const steps = [
  {
    number: 1,
    title: 'Terapkan',
    text: 'Pasang timeout, retry, dan circuit breaker di proyekmu sesuai buku praktik. Fallback bersifat opsional.',
  },
  {
    number: 2,
    title: 'Uji',
    text: 'Pakai chaos.js untuk membuat service lambat, gagal, atau putus, lalu jalankan skenario ujinya.',
  },
  {
    number: 3,
    title: 'Laporkan',
    text: 'Tulis laporan praktikum: perubahan yang kamu buat, cara kerja tiap pola, dan bukti screenshot.',
  },
]

export default function ExercisePage() {
  return (
    <main className="exercise-page">
      <section className="exercise-content" aria-labelledby="exercise-title">
        <div className="exercise-topbar">
          <span className="exercise-label">LATIHAN</span>
          <span className="exercise-meeting">Pertemuan 12</span>
        </div>

        <h1 id="exercise-title">Terapkan di Proyekmu dan Tulis Laporan Praktikum</h1>

        <div className="exercise-cards">
          {steps.map((step) => (
            <article className={`exercise-card exercise-card-${step.number}`} key={step.number}>
              <div className="exercise-card-heading">
                <span className="exercise-number">{step.number}</span>
                <h2>{step.title}</h2>
              </div>
              <p>{step.text}</p>
            </article>
          ))}
        </div>

        <div className="exercise-notice">
          <p>
            Laporan maksimal 10 halaman, tidak termasuk sampul dan daftar pustaka.
            Ditulis dalam format praktikum formal. Referensi yang dipakai dicantumkan
            di daftar pustaka dengan sitasi APA.
          </p>
        </div>

        <div className="exercise-evidence">
          <strong>Bukti screenshot untuk</strong>
          <div className="exercise-tags" aria-label="Jenis bukti screenshot">
            <span className="exercise-tag exercise-tag-blue">Timeout</span>
            <span className="exercise-tag exercise-tag-green">Retry</span>
            <span className="exercise-tag exercise-tag-teal">Circuit breaker</span>
            <span className="exercise-tag exercise-tag-orange">Fallback (opsional)</span>
          </div>
        </div>

        <p className="exercise-citation">
          Aturan lengkap ada di dokumen Ketentuan Laporan Praktikum Resilience Pattern.
        </p>
      </section>

      <footer className="exercise-footer">
        <span>MICROSERVICES <b>•</b> POLITEKNIK NEGERI PADANG</span>
        <span><em>Latihan</em> <i>12</i></span>
      </footer>
    </main>
  )
}
