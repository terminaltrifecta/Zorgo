import gsap from "gsap"


export function animatePageIn() {
    
    const tl = gsap.timeline();

    tl.set(".bar", {
        yPercent: 0,
    }).to(".bar", {
        yPercent: 100,
        stagger: 0.03,
        ease: "power2.inOut"
    })
}

export function animatePageOut(href: string, router: any) {

const tl = gsap.timeline();

    tl.set(".bar", {
        yPercent: -100,
    }).to(".bar", {
        yPercent: 0,
        stagger: 0.03,
        ease: "power2.inOut",
        onComplete: () => {
            console.log("animation out complete!");
            router.push(href);
        }
    })
}