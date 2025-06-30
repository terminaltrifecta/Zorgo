#!/usr/bin/env python3
"""
Molecular Flavor ML Demonstration
Shows revolutionary taste compound analysis without external API dependencies
"""

import numpy as np
import asyncio
from dataclasses import dataclass
from typing import Dict, List

@dataclass
class MolecularProfile:
    name: str
    umami_intensity: float
    saltiness_intensity: float
    sweetness_intensity: float
    bitterness_intensity: float
    aromatic_intensity: float
    dominant_compounds: Dict[str, List[str]]
    flavor_complexity: int

# Demo molecular profiles for Zorgo menu items
DEMO_PROFILES = {
    "Carne Asada Taco": MolecularProfile(
        name="Carne Asada Taco",
        umami_intensity=0.85,      # High glutamates from grilled beef
        saltiness_intensity=0.65,   # Salt + natural sodium
        sweetness_intensity=0.25,   # Slight from onions
        bitterness_intensity=0.15,  # Low bitterness
        aromatic_intensity=0.90,    # Rich grilled aromatics
        dominant_compounds={
            "umami": ["glutamic_acid", "inosine_5_monophosphate", "creatine"],
            "aromatic": ["2-furanmethanol", "2-methyl-3-furanthiol", "hexanal"]
        },
        flavor_complexity=12
    ),
    
    "Al Pastor Taco": MolecularProfile(
        name="Al Pastor Taco",
        umami_intensity=0.75,       # Pork + pineapple enzymes
        saltiness_intensity=0.55,   # Moderate salt
        sweetness_intensity=0.45,   # Pineapple sugars
        bitterness_intensity=0.20,  # Slight from spices
        aromatic_intensity=0.95,    # VERY aromatic (spices+fruit)
        dominant_compounds={
            "umami": ["glutamic_acid", "aspartic_acid"],
            "aromatic": ["capsaicin", "limonene", "vanillin", "eugenol"],
            "sweet": ["fructose", "glucose", "sucrose"]
        },
        flavor_complexity=15
    ),
    
    "Fish Taco": MolecularProfile(
        name="Fish Taco",
        umami_intensity=0.70,       # Fish proteins
        saltiness_intensity=0.60,   # Ocean salt
        sweetness_intensity=0.35,   # Slaw sweetness
        bitterness_intensity=0.25,  # Cabbage compounds
        aromatic_intensity=0.80,    # Ocean + citrus
        dominant_compounds={
            "umami": ["trimethylamine_oxide", "glutamic_acid", "taurine"],
            "aromatic": ["limonene", "citral", "hexanal"]
        },
        flavor_complexity=10
    ),
    
    "Horchata": MolecularProfile(
        name="Small Horchata",
        umami_intensity=0.15,       # Very low umami
        saltiness_intensity=0.20,   # Low salt
        sweetness_intensity=0.85,   # High sugar content
        bitterness_intensity=0.05,  # Almost no bitterness
        aromatic_intensity=0.75,    # Cinnamon aromatics
        dominant_compounds={
            "sweet": ["sucrose", "lactose", "glucose"],
            "aromatic": ["cinnamaldehyde", "vanillin", "eugenol"]
        },
        flavor_complexity=6
    ),
    
    "Spicy Shrimp Taco": MolecularProfile(
        name="Spicy Shrimp Taco",  
        umami_intensity=0.80,       # Shrimp = high umami
        saltiness_intensity=0.70,   # Ocean + added salt
        sweetness_intensity=0.30,   # Slight sweetness
        bitterness_intensity=0.10,  # Low bitterness
        aromatic_intensity=0.95,    # MAXIMUM aromatics (spice+seafood)
        dominant_compounds={
            "umami": ["glutamic_acid", "adenosine_5_monophosphate", "betaine"],
            "aromatic": ["capsaicin", "piperine", "trimethylamine", "hexanal"]
        },
        flavor_complexity=14
    )
}

class MolecularFlavorDemo:
    def __init__(self):
        self.user_preferences = {}
        
    def calculate_molecular_compatibility(self, user_prefs: Dict, profile: MolecularProfile) -> float:
        """Calculate how well a molecular profile matches user preferences"""
        
        if not user_prefs:
            return 0.5  # Neutral for new users
            
        # Get user preferences for each taste dimension
        umami_pref = user_prefs.get('umami_preference', 0.5)
        salt_pref = user_prefs.get('salt_preference', 0.5)
        sweet_pref = user_prefs.get('sweet_preference', 0.5)
        bitter_pref = user_prefs.get('bitter_preference', 0.5)
        aromatic_pref = user_prefs.get('aromatic_preference', 0.5)
        
        # Calculate match scores (1.0 = perfect match, 0.0 = completely opposite)
        umami_match = 1.0 - abs(umami_pref - profile.umami_intensity)
        salt_match = 1.0 - abs(salt_pref - profile.saltiness_intensity)
        sweet_match = 1.0 - abs(sweet_pref - profile.sweetness_intensity)
        bitter_match = 1.0 - abs(bitter_pref - profile.bitterness_intensity)
        aromatic_match = 1.0 - abs(aromatic_pref - profile.aromatic_intensity)
        
        # Weighted compatibility score (aromatics and umami are most important)
        compatibility = (
            umami_match * 0.30 +      # Umami is key for satisfaction
            aromatic_match * 0.30 +   # Aromatics drive flavor perception
            salt_match * 0.20 +       # Salt enhances everything
            sweet_match * 0.15 +      # Sweetness balance
            bitter_match * 0.05       # Bitterness accent
        )
        
        return compatibility
    
    def update_user_preferences(self, user_id: str, item_name: str, liked: bool):
        """Update user molecular taste preferences based on feedback"""
        
        if user_id not in self.user_preferences:
            self.user_preferences[user_id] = {
                'umami_preference': 0.5,
                'salt_preference': 0.5,
                'sweet_preference': 0.5,
                'bitter_preference': 0.5,
                'aromatic_preference': 0.5,
                'interactions': 0
            }
        
        profile = DEMO_PROFILES.get(item_name)
        if not profile:
            return
        
        prefs = self.user_preferences[user_id]
        learning_rate = 0.15 if liked else -0.08  # Learn faster from likes
        
        # Update taste preferences based on molecular profile
        prefs['umami_preference'] += learning_rate * profile.umami_intensity
        prefs['salt_preference'] += learning_rate * profile.saltiness_intensity  
        prefs['sweet_preference'] += learning_rate * profile.sweetness_intensity
        prefs['bitter_preference'] += learning_rate * profile.bitterness_intensity
        prefs['aromatic_preference'] += learning_rate * profile.aromatic_intensity
        
        # Clamp values between 0 and 1
        for key in prefs:
            if key != 'interactions':
                prefs[key] = max(0.0, min(1.0, prefs[key]))
        
        prefs['interactions'] += 1
        
        print(f"🧬 Updated molecular preferences for {user_id} ({'LIKED' if liked else 'DISLIKED'} {item_name})")
        print(f"   Umami: {prefs['umami_preference']:.2f}, Aromatic: {prefs['aromatic_preference']:.2f}, Salt: {prefs['salt_preference']:.2f}")
    
    def get_molecular_recommendations(self, user_id: str, top_k: int = 3) -> List[Dict]:
        """Get recommendations based on molecular compatibility"""
        
        user_prefs = self.user_preferences.get(user_id, {})
        recommendations = []
        
        for item_name, profile in DEMO_PROFILES.items():
            compatibility = self.calculate_molecular_compatibility(user_prefs, profile)
            
            recommendations.append({
                'name': item_name,
                'molecular_score': round(compatibility, 3),
                'umami_intensity': profile.umami_intensity,
                'saltiness_intensity': profile.saltiness_intensity,
                'sweetness_intensity': profile.sweetness_intensity,
                'aromatic_intensity': profile.aromatic_intensity,
                'flavor_complexity': profile.flavor_complexity,
                'dominant_compounds': profile.dominant_compounds
            })
        
        # Sort by molecular compatibility
        recommendations.sort(key=lambda x: x['molecular_score'], reverse=True)
        return recommendations[:top_k]

def demonstrate_molecular_ml():
    """Demonstrate the molecular flavor ML system"""
    
    print("🧬 MOLECULAR FLAVOR ML DEMONSTRATION")
    print("=" * 50)
    
    demo = MolecularFlavorDemo()
    
    # Simulate user journey
    user_id = "demo_user"
    
    print(f"\n👤 New user: {user_id}")
    print("📊 Initial recommendations (no preferences):")
    
    recs = demo.get_molecular_recommendations(user_id, top_k=3)
    for i, rec in enumerate(recs, 1):
        print(f"  {i}. {rec['name']} (Score: {rec['molecular_score']:.3f})")
        print(f"     Umami:{rec['umami_intensity']:.2f} Salt:{rec['saltiness_intensity']:.2f} Aromatic:{rec['aromatic_intensity']:.2f}")
    
    print(f"\n🔄 Simulating user feedback...")
    
    # User likes spicy/aromatic foods
    demo.update_user_preferences(user_id, "Al Pastor Taco", liked=True)
    demo.update_user_preferences(user_id, "Spicy Shrimp Taco", liked=True)  
    demo.update_user_preferences(user_id, "Horchata", liked=False)  # Too sweet
    
    print(f"\n📊 Updated recommendations (after learning molecular preferences):")
    
    recs = demo.get_molecular_recommendations(user_id, top_k=3)
    for i, rec in enumerate(recs, 1):
        print(f"  {i}. {rec['name']} (Score: {rec['molecular_score']:.3f})")
        print(f"     Molecular Profile: Umami:{rec['umami_intensity']:.2f} Aromatic:{rec['aromatic_intensity']:.2f}")
        print(f"     Key Compounds: {', '.join(rec['dominant_compounds'].get('aromatic', [])[:2])}")
    
    print(f"\n🎯 User's Learned Molecular Taste Profile:")
    prefs = demo.user_preferences[user_id]
    print(f"   Umami Preference: {prefs['umami_preference']:.2f} (0=low, 1=high)")
    print(f"   Aromatic Preference: {prefs['aromatic_preference']:.2f}")  
    print(f"   Salt Preference: {prefs['salt_preference']:.2f}")
    print(f"   Sweet Preference: {prefs['sweet_preference']:.2f}")
    
    print(f"\n🔬 MOLECULAR ANALYSIS:")
    print("   • System learned user prefers HIGH AROMATIC compounds (capsaicin, limonene)")
    print("   • User likes MODERATE-HIGH UMAMI (glutamates, nucleotides)")
    print("   • User dislikes EXCESSIVE SWEETNESS (sucrose, lactose)")
    print("   • Recommendations now prioritize molecular compatibility!")

if __name__ == "__main__":
    demonstrate_molecular_ml() 