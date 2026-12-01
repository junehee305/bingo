// 자리 표시 화면 (빌드 통과용). 기능 명세: app/profile/README.md
export default function MyProfilePage() {
  return (
    <main className="p-6">
      <h1 className="text-xl font-bold">내 프로필</h1>
      <p className="mt-2 text-sm text-gray-500">
        담당: 하연 · 자세한 내용은 app/profile/README.md
      </p>
    </main>
  );
}
