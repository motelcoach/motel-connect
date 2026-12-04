export function DevLoginLink({ url }: { url?: string }) {
  if (!url) return null;

  return (
    <a
      href={url}
      className="mt-4 inline-flex text-sm text-slate-500 underline-offset-2 hover:underline"
    >
      Open Login Link (Dev)
    </a>
  );
}
