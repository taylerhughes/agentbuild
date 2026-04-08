export default function Home() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-gray-900 mb-4">
          PROJECT_NAME
        </h1>
        <p className="text-xl text-gray-600 mb-8">
          Built with Forge
        </p>
        <div className="inline-flex items-center gap-2 px-6 py-3 bg-white rounded-lg shadow-md">
          <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
          <span className="text-gray-700 font-medium">Deployment successful</span>
        </div>
      </div>
    </div>
  );
}
