import Link from "next/link";

export default function HomePage() {
  return (
    <main>
      <h1>Apotek</h1>
      <p>Katalog dan tebus resep online akan hadir.</p>
      <p><Link href="/masuk">Masuk (staf)</Link></p>
    </main>
  );
}
