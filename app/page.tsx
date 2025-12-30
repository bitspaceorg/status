import ProjectTable from "@/app/components/ProjectTable";


export default function Home() {
  return (
    <div className="flex min-h-screen items-start justify-center bg-zinc-50 font-sans scrollbar-hide">
      <main className="flex min-h-screen w-full max-w-6xl flex-col gap-6 py-10 px-6 sm:px-8 md:px-12">
        <h1 className="text-3xl font-semibold tracking-tight text-black"> bitspace::status </h1>
        <ProjectTable />
      </main>
    </div>
  );
}
