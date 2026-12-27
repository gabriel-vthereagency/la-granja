/** The Summer Cup mushroom, the same one the web uses. Purely decorative. */
export function Hongo({ className }: { className: string }) {
  return <img src={`${import.meta.env.BASE_URL}hongo.png`} alt="" className={className} />
}
