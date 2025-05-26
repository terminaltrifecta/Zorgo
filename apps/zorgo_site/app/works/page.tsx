import React from "react";
import Hero from "../Hero"; // Assuming Hero component is in the parent directory
import Link from "next/link";
import Image from "next/image"; // For potentially adding a screenshot later

export default function WorksPage() { // Changed function name to WorksPage
  return (
    <div>
      <Hero
        primary="Our Work & Impact"
        secondary="We specialize in crafting beautiful, functional websites with integrated online ordering systems that drive growth for restaurants."
      />
      
      <div className="p-12 space-y-8">
        <section className="space-y-4">
          <h2 className="font-bold text-3xl border-b pb-2 border-purple-500">Amigo&apos;s Street Tacos</h2>
          
          <div className="grid md:grid-cols-2 gap-8 items-center">
            <div className="space-y-3">
              <p className="text-lg">
                For Amigo&apos;s Street Tacos, we developed a modern, user-friendly website featuring our seamless online ordering system directly embedded.
              </p>
              <p className="text-lg">
                The new platform has significantly enhanced their online presence, making it much easier for customers to discover their menu and place orders directly.
              </p>
              <h3 className="font-semibold text-xl">Key Outcomes:</h3>
              <ul className="list-disc list-inside space-y-1 text-lg">
                <li><strong>New Customer Acquisition:</strong> The professional website and streamlined ordering process have attracted new customers.</li>
                <li><strong>Improved Ordering Experience:</strong> Customers enjoy a hassle-free ordering experience, leading to increased satisfaction and repeat business.</li>
                <li><strong>Operational Efficiency:</strong> The integrated system simplifies order management for the restaurant staff.</li>
              </ul>
              <p className="text-lg">
                Visit their website to see our work in action: 
                <Link href="https://amigosstreettacos.net" target="_blank" rel="noopener noreferrer" className="text-purple-600 hover:text-purple-800 font-semibold underline ml-1">
                  amigosstreettacos.net
                </Link>
              </p>
            </div>
            <div>
              <Image src="/amigospage.png" alt="Amigo&apos;s Street Tacos Website Screenshot" width={600} height={400} className="rounded-lg shadow-lg" /> 
              <p className="text-sm text-center mt-2 text-gray-600">A glimpse of the Amigo&apos;s Street Tacos website powered by Zorgo.</p>
            </div>
          </div>
        </section>


      </div>


      <div className="p-12 space-y-4 text-center">
        <h2 className="font-bold text-2xl">Interested in working with us?</h2>
        <p className="text-lg">
          Let us help your restaurant thrive online. 
          <Link href="/contact" className="text-purple-600 hover:text-purple-800 font-semibold underline ml-1">
            Contact us today!
          </Link>
        </p>
      </div>

    </div>
  );
} 
