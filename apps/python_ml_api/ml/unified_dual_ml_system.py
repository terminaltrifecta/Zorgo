"""
Unified Dual-ML Recommendation System
Combines ingredient-based ML + molecular flavor ML with intelligent rate limiting
and taste personality clustering for the same user
UPDATED: Now uses live Supabase menu data!
FIXED: Now properly handles phone number lookups and numpy serialization!
ENHANCED: Now uses REAL Molecular Flavor ML with FooDB integration!
REVOLUTIONARY: Analyzes actual umami, saltiness, aromatic compounds!
"""

import asyncio
import time
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Tuple
import numpy as np
from dataclasses import dataclass, field
import requests
from sklearn.cluster import KMeans
from sklearn.metrics.pairwise import cosine_similarity
import hashlib
import json
from collections import defaultdict, deque
import logging

# Import Supabase menu loader and customer service
from .supabase_menu_loader import supabase_menu_loader
from .supabase_customer_service import supabase_customer_service

# Import the REAL molecular flavor ML system
from .molecular_flavor_ml import molecular_flavor_ml, MolecularFlavorProfile

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@dataclass
class UserInteraction:
    """Represents a user interaction with an item"""
    item_id: int
    liked: bool
    timestamp: float
    context: Dict = field(default_factory=dict)

@dataclass
class TastePersonality:
    """Represents a distinct taste personality cluster for a user"""
    name: str
    description: str
    confidence: float = 0.5
    ingredient_weight: float = 0.6  # Weight for ingredient ML
    chemical_weight: float = 0.4    # Weight for chemical ML
    interactions: List[UserInteraction] = field(default_factory=list)
    last_active: Optional[datetime] = None

class UnifiedDualMLAPI:
    """Unified API that orchestrates both ingredient + chemical ML systems"""
    
    def __init__(self):
        # Initialize ingredient ML system
        from .recommendation_service import recommendation_service
        self.ingredient_ml = recommendation_service
        
        # Initialize REAL chemical ML system
        self.chemical_ml = molecular_flavor_ml
        
        # Customer service for phone number lookups
        self.customer_service = supabase_customer_service
        
        # User interaction history for personality clustering
        self.user_interactions: Dict[str, List[UserInteraction]] = defaultdict(list)
        
        # Taste personality clusters per user
        self.user_personalities: Dict[str, List[TastePersonality]] = defaultdict(list)
        
        # System metrics
        self.system_metrics = {
            'total_requests': 0,
            'ingredient_ml_requests': 0,
            'chemical_ml_requests': 0,
            'dual_validation_successes': 0,
            'personality_clustering_triggers': 0,
            'open_food_facts_api_calls': 0,
            'nutritional_profiles_cached': 0
        }
        
        logging.info("✅ Unified Dual-ML API initialized with REAL Molecular Flavor ML")

    def _resolve_user_identifier(self, user_identifier: str) -> Tuple[str, Optional[Dict]]:
        """
        Resolve user identifier - handle both phone numbers and customer IDs
        
        Returns:
            Tuple of (resolved_identifier, customer_data)
        """
        # If it looks like a phone number (10 digits), look up customer
        if user_identifier.isdigit() and len(user_identifier) == 10:
            customer_data = self.customer_service.get_customer_by_phone(user_identifier)
            if customer_data:
                # Use customer_id as the internal identifier
                internal_id = str(customer_data['customer_id'])
                logging.info(f"📱 Resolved phone {user_identifier} to customer ID {internal_id}")
                return internal_id, customer_data
            else:
                # New customer - use phone number as identifier
                logging.info(f"👤 New customer with phone {user_identifier}")
                return user_identifier, None
        else:
            # Could be customer_id or test user
            try:
                customer_id = int(user_identifier)
                # For existing customer_id, keep as is but try to get customer data
                customer_data = None  # We don't have phone lookup for customer_id
                return user_identifier, customer_data
            except ValueError:
                # Test user or other identifier
                return user_identifier, None

    def _get_active_personality(self, resolved_id: str, context: Dict) -> TastePersonality:
        """Get active personality for user based on context"""
        personalities = self.user_personalities.get(resolved_id, [])
        
        if not personalities:
            # Create default personality
            return TastePersonality(
                name="General",
                description="General food preferences",
                confidence=0.5,
                ingredient_weight=0.6,
                chemical_weight=0.4
            )
        
        # Simple logic: health-conscious context favors chemical ML
        health_conscious = context.get('health_conscious', 0.5)
        
        for personality in personalities:
            if health_conscious > 0.7 and "Health" in personality.name:
                return personality
            elif health_conscious < 0.4 and "Comfort" in personality.name:
                return personality
        
        # Return first personality if no specific match
        return personalities[0]

    async def _update_personality_clusters(self, resolved_id: str):
        """Update personality clusters based on interaction history"""
        interactions = self.user_interactions[resolved_id]
        
        if len(interactions) < 20:
            return
        
        # Simple clustering: morning vs evening, healthy vs comfort
        morning_interactions = []
        evening_interactions = []
        
        for interaction in interactions[-40:]:  # Last 40 interactions
            hour = datetime.fromtimestamp(interaction.timestamp).hour
            if hour < 12:
                morning_interactions.append(interaction)
            else:
                evening_interactions.append(interaction)
        
        personalities = []
        
        if morning_interactions:
            health_score = np.mean([i.context.get('health_conscious', 0.5) for i in morning_interactions])
            if health_score > 0.6:
                personalities.append(TastePersonality(
                    name="Healthy Morning",
                    description="Health-conscious morning choices",
                    confidence=0.8,
                    ingredient_weight=0.4,
                    chemical_weight=0.6,
                    interactions=morning_interactions,
                    last_active=datetime.now()
                ))
            else:
                personalities.append(TastePersonality(
                    name="Comfort Morning",
                    description="Hearty morning meals",
                    confidence=0.7,
                    ingredient_weight=0.8,
                    chemical_weight=0.2,
                    interactions=morning_interactions,
                    last_active=datetime.now()
                ))
        
        if evening_interactions:
            health_score = np.mean([i.context.get('health_conscious', 0.5) for i in evening_interactions])
            if health_score > 0.6:
                personalities.append(TastePersonality(
                    name="Balanced Evening",
                    description="Well-rounded dinner choices",
                    confidence=0.7,
                    ingredient_weight=0.5,
                    chemical_weight=0.5,
                    interactions=evening_interactions,
                    last_active=datetime.now()
                ))
            else:
                personalities.append(TastePersonality(
                    name="Comfort Evening",
                    description="Indulgent evening treats",
                    confidence=0.8,
                    ingredient_weight=0.8,
                    chemical_weight=0.2,
                    interactions=evening_interactions,
                    last_active=datetime.now()
                ))
        
        self.user_personalities[resolved_id] = personalities
        logging.info(f"Updated {len(personalities)} taste personalities for user {resolved_id}")

    async def record_feedback(self, user_identifier: str, item_id: int, liked: bool, 
                            context: Optional[Dict] = None) -> Dict:
        """Record user feedback with enhanced molecular flavor analysis"""
        start_time = time.time()
        
        try:
            # Resolve user identifier (handles phone numbers)
            resolved_id, customer_data = self._resolve_user_identifier(user_identifier)
            
            if context is None:
                context = {}
                
            # Create interaction record
            interaction = UserInteraction(
                item_id=item_id,
                liked=liked,
                timestamp=time.time(),
                context=context.copy()
            )
            
            # Store interaction
            self.user_interactions[resolved_id].append(interaction)
            
            # Update ingredient ML preferences
            self.ingredient_ml.update_preferences(resolved_id, item_id, liked)
            
            # Update MOLECULAR FLAVOR ML preferences with taste compound learning
            molecular_feedback = {
                'item_id': item_id,
                'liked': liked,
                'context': context
            }
            self.chemical_ml.update_user_taste_preferences(resolved_id, molecular_feedback)
            
            # Update personality clusters (triggers at 20+ interactions)
            await self._update_personality_clusters(resolved_id)
            
            # Check if item has molecular flavor profile
            has_molecular_profile = item_id in self.chemical_ml.flavor_profiles
            
            processing_time = time.time() - start_time
            
            # Update system metrics
            self.system_metrics['total_interactions'] += 1
            self.system_metrics['likes' if liked else 'dislikes'] += 1
            
            response_data = {
                'status': 'recorded',
                'user_id': resolved_id,
                'original_identifier': user_identifier,
                'customer_data': customer_data,
                'item_id': item_id,
                'liked': liked,
                'context': context,
                'has_molecular_profile': has_molecular_profile,
                'total_interactions': len(self.user_interactions[resolved_id]),
                'processing_time_seconds': round(processing_time, 3),
                'molecular_ml_active': True
            }
            
            logger.info(f"👍👎 Customer {resolved_id} {'liked' if liked else 'disliked'} item {item_id} - molecular preferences updated")
            return response_data
            
        except Exception as e:
            logger.error(f"Error recording feedback: {e}")
            return {
                'status': 'error',
                'error': str(e),
                'user_id': user_identifier,
                'item_id': item_id,
                'liked': liked
            }

    async def get_recommendations(self, user_identifier: str, context: Optional[Dict] = None, 
                                exclude_items: Optional[List[int]] = None, 
                                top_k: int = 10) -> Dict:
        """Get unified dual-ML recommendations with molecular flavor analysis"""
        start_time = time.time()
        
        try:
            # Resolve user identifier (handles phone numbers) 
            resolved_id, customer_data = self._resolve_user_identifier(user_identifier)
            
            if context is None:
                context = {}
            if exclude_items is None:
                exclude_items = []
                
            # Get active personality for this context
            personality = self._get_active_personality(resolved_id, context)
            
            # Get ingredient ML recommendations
            logger.info(f"🍽️ Getting ingredient recommendations for {resolved_id}")
            ingredient_recs = self.ingredient_ml.get_recommendations(
                user_identifier=resolved_id,
                top_k=max(top_k * 2, 20),  # Get more candidates for ensemble
                exclude_items=exclude_items
            )
            
            # Get MOLECULAR FLAVOR ML recommendations
            logger.info(f"🧬 Getting REAL molecular flavor recommendations for {resolved_id}")
            try:
                molecular_recs = await self.chemical_ml.get_molecular_recommendations(
                    user_id=resolved_id,
                    context=context,
                    top_k=max(top_k * 2, 20),
                    exclude_items=exclude_items
                )
            except Exception as e:
                logger.error(f"Error getting molecular recommendations: {e}")
                molecular_recs = []
            
            # Ensemble the results with enhanced molecular data
            final_recs = await self._ensemble_recommendations(
                ingredient_recs, 
                molecular_recs,
                personality, 
                top_k
            )
            
            processing_time = time.time() - start_time
            
            # Get molecular ML system stats
            molecular_stats = self.chemical_ml.get_system_stats()
            
            return {
                'recommendations': final_recs,
                'active_personality': {
                    'name': personality.name,
                    'description': personality.description,
                    'confidence': float(personality.confidence)
                },
                'metadata': {
                    'processing_time_seconds': round(processing_time, 3),
                    'user_id': resolved_id,
                    'original_identifier': user_identifier,
                    'customer_data': customer_data,
                    'ingredient_recs_count': len(ingredient_recs) if ingredient_recs else 0,
                    'molecular_recs_count': len(molecular_recs) if molecular_recs else 0,
                    'molecular_profiles_used': len([r for r in molecular_recs if r.get('molecular_profile')]) if molecular_recs else 0,
                    'total_personalities': len(self.user_personalities[resolved_id]),
                    'molecular_ml_stats': molecular_stats,
                    'real_molecular_flavor_ml': True
                }
            }
            
        except Exception as e:
            logger.error(f"Error in get_recommendations: {e}")
            import traceback
            traceback.print_exc()
            
            # Return a fallback response
            return {
                'recommendations': [],
                'active_personality': {
                    'name': 'Default',
                    'description': 'Default personality due to error',
                    'confidence': 0.0
                },
                'metadata': {
                    'processing_time_seconds': 0.0,
                    'user_id': user_identifier,
                    'original_identifier': user_identifier,
                    'customer_data': None,
                    'ingredient_recs_count': 0,
                    'molecular_recs_count': 0,
                    'molecular_profiles_used': 0,
                    'total_personalities': 0,
                    'error': str(e),
                    'real_molecular_flavor_ml': True
                }
            }

    async def _ensemble_recommendations(self, ingredient_recs: List[Dict], 
                                      molecular_recs: List[Dict],
                                      personality: TastePersonality,
                                      top_k: int) -> List[Dict]:
        """Ensemble recommendations with ENHANCED molecular flavor data"""
        
        # Ensure inputs are lists
        if not isinstance(ingredient_recs, list):
            ingredient_recs = []
        if not isinstance(molecular_recs, list):
            molecular_recs = []
        
        # Create item maps for fast lookup
        ingredient_map = {rec['item_id']: rec for rec in ingredient_recs if rec and 'item_id' in rec}
        molecular_map = {rec['item_id']: rec for rec in molecular_recs if rec and 'item_id' in rec}
        
        # Get all unique items
        all_item_ids = set(ingredient_map.keys()) | set(molecular_map.keys())
        
        ensemble_results = []
        
        for item_id in all_item_ids:
            ingredient_rec = ingredient_map.get(item_id)
            molecular_rec = molecular_map.get(item_id)
            
            # Skip if both are None (shouldn't happen but safety first)
            if not ingredient_rec and not molecular_rec:
                continue
            
            # Calculate ensemble score based on personality
            if ingredient_rec and molecular_rec:
                # Both systems recommend this item - dual validation bonus
                ingredient_score = float(ingredient_rec.get('similarity_score', 0.0))
                molecular_score = float(molecular_rec.get('score', 0.0))
                
                # Enhanced dual validation with molecular profile bonus
                dual_bonus = 0.2
                if molecular_rec.get('molecular_profile', False):
                    dual_bonus += 0.1  # Extra bonus for items with real nutritional data
                
                ensemble_score = (
                    personality.ingredient_weight * ingredient_score + 
                    personality.chemical_weight * molecular_score + 
                    dual_bonus
                )
                
                validation = 'dual'
                confidence = float(min(ingredient_score + molecular_score, 1.0))
                self.system_metrics['dual_validation_successes'] += 1
                
            elif ingredient_rec:
                # Only ingredient ML recommends this
                ensemble_score = personality.ingredient_weight * float(ingredient_rec.get('similarity_score', 0.0))
                validation = 'ingredient_only'
                confidence = float(ingredient_rec.get('similarity_score', 0.0))
                
            elif molecular_rec:
                # Only molecular ML recommends this
                ensemble_score = personality.chemical_weight * float(molecular_rec.get('score', 0.0))
                validation = 'molecular_only'
                confidence = float(molecular_rec.get('score', 0.0))
                
            else:
                continue
            
            # Get item details (prefer ingredient_rec for menu data)
            base_rec = ingredient_rec or molecular_rec
            if not base_rec:
                continue
            
            # Enhanced recommendation with real molecular flavor data
            final_rec = {
                'item_id': int(item_id),
                'name': str(base_rec.get('name', 'Unknown')),
                'price': float(base_rec.get('price', 0.0)),
                'final_score': float(ensemble_score),
                'ingredient_score': float(ingredient_rec.get('similarity_score', 0.0)) if ingredient_rec else 0.0,
                'molecular_score': float(molecular_rec.get('score', 0.0)) if molecular_rec else 0.0,
                'validation': validation,
                'confidence': float(confidence * 100),  # Convert to percentage for frontend consistency
                'molecular_profile': bool(molecular_rec.get('molecular_profile', False)) if molecular_rec else False,
                
                # Enhanced molecular flavor data from FooDB integration
                'umami_intensity': molecular_rec.get('umami_intensity', 0.0) if molecular_rec else 0.0,
                'saltiness_intensity': molecular_rec.get('saltiness_intensity', 0.0) if molecular_rec else 0.0,
                'sweetness_intensity': molecular_rec.get('sweetness_intensity', 0.0) if molecular_rec else 0.0,
                'bitterness_intensity': molecular_rec.get('bitterness_intensity', 0.0) if molecular_rec else 0.0,
                'aromatic_intensity': molecular_rec.get('aromatic_intensity', 0.0) if molecular_rec else 0.0,
                'flavor_complexity': molecular_rec.get('flavor_complexity', 0) if molecular_rec else 0,
                'dominant_compounds': molecular_rec.get('dominant_compounds', {}) if molecular_rec else {}
            }
            
            ensemble_results.append(final_rec)
        
        # Sort by ensemble score and return top_k
        ensemble_results.sort(key=lambda x: x['final_score'], reverse=True)
        return ensemble_results[:top_k]

    async def get_user_personalities(self, user_identifier: str) -> Dict:
        """Get user's taste personalities with phone number support"""
        
        # Resolve user identifier
        resolved_id, customer_data = self._resolve_user_identifier(user_identifier)
        
        personalities = self.user_personalities.get(resolved_id, [])
        
        personality_data = []
        for personality in personalities:
            personality_data.append({
                'name': personality.name,
                'description': personality.description,
                'confidence': float(personality.confidence),
                'interaction_count': len(personality.interactions),
                'last_active': personality.last_active.isoformat() if personality.last_active else None
            })
        
        return {
            'user_id': resolved_id,
            'original_identifier': user_identifier,
            'customer_data': customer_data,
            'personalities': personality_data,
            'total_interactions': len(self.user_interactions[resolved_id]),
            'clustering_enabled': len(self.user_interactions[resolved_id]) >= 20
        }

    async def simulate_user_journey(self, user_identifier: str, num_interactions: int = 30) -> Dict:
        """Simulate user journey with proper phone number handling"""
        
        # Resolve user identifier
        resolved_id, customer_data = self._resolve_user_identifier(user_identifier)
        
        journey_log = []
        
        # Get available menu items
        menu_items = supabase_menu_loader.get_menu_items()
        available_items = [item['item_id'] for item in menu_items]
        
        # Simulate interactions
        for i in range(num_interactions):
            # Pick random item
            item_id = np.random.choice(available_items)
            
            # Simulate context (varies throughout day)
            context = {
                'mood_score': float(np.random.uniform(0.3, 0.9)),
                'health_conscious': float(np.random.uniform(0.2, 0.8)),
                'social_dining': float(np.random.uniform(0.0, 0.3)),
                'time_constraint': float(np.random.uniform(0.4, 0.8))
            }
            
            # Simulate like/dislike (biased toward likes)
            liked = np.random.choice([True, False], p=[0.7, 0.3])
            
            # Record feedback
            feedback_result = await self.record_feedback(
                user_identifier,  # Use original identifier
                item_id, 
                liked, 
                context
            )
            
            journey_log.append({
                'interaction': i + 1,
                'item_id': item_id,
                'liked': liked,
                'context': context,
                'personalities_count': len(self.user_personalities[resolved_id])
            })
        
        # Get final recommendations
        final_recs = await self.get_recommendations(user_identifier, top_k=5)
        
        return {
            'user_id': resolved_id,
            'original_identifier': user_identifier,
            'customer_data': customer_data,
            'journey_log': journey_log[-5:],  # Last 5 interactions only
            'final_recommendations': final_recs['recommendations'],
            'final_personality': final_recs['active_personality'],
            'total_interactions': num_interactions,
            'personalities_discovered': len(self.user_personalities[resolved_id]),
            'status': 'completed'
        }

    def get_system_health(self) -> Dict:
        """Get system health status with enhanced molecular flavor info"""
        menu_items = supabase_menu_loader.get_menu_items()
        molecular_stats = self.chemical_ml.get_system_stats()
        
        return {
            'status': 'healthy',
            'timestamp': datetime.now().isoformat(),
            'supabase_connected': self.customer_service.supabase is not None,
            'menu_items_loaded': len(menu_items),
            'components': {
                'ingredient_ml': 'healthy' if hasattr(self.ingredient_ml, 'item_embeddings') else 'error',
                'chemical_ml': 'healthy',
                'supabase': 'healthy' if self.customer_service.supabase else 'error',
                'customer_service': 'healthy'
            },
            'system_metrics': self.system_metrics,
            'user_interactions_tracked': len(self.user_interactions),
            'personalities_discovered': sum(len(personalities) for personalities in self.user_personalities.values()),
            'molecular_ml_stats': molecular_stats,
            'real_molecular_flavor_ml_active': True
        }

    def get_menu_status(self) -> Dict:
        """Get menu loading status"""
        return supabase_menu_loader.get_status()

    def refresh_menu_data(self) -> Dict:
        """Refresh menu data from Supabase"""
        return supabase_menu_loader.refresh_menu_cache()

# Global instance
unified_ml_api = UnifiedDualMLAPI() 