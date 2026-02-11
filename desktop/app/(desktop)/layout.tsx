import LayoutWrapper from "@/components/layoutWrapper"
export default function HomeLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <LayoutWrapper>{children}</LayoutWrapper>
        </>
    )
}