import Link from "next/link";
import styles from "./SiteFooter.module.css";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <Link href="/about#credits">Credits</Link>
      <Link href="/about#terms">Terms</Link>
      <Link href="/about#privacy">Privacy</Link>
    </footer>
  );
}
