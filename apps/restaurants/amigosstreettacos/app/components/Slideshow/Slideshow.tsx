import "bootstrap/dist/css/bootstrap.css";
import Carousel from "react-bootstrap/Carousel";
import "./Slideshow.css"
import Image from "next/image";
import { usePromotions } from "@zorgo/website-core";

function Slideshow() {
  const { activePromotions } = usePromotions();

  return (
    <Carousel controls={true} touch={true}>
      {activePromotions.map(promo => (
          <Carousel.Item key={promo.id} interval={5000}>
            <Image
              className="carouselImage"
              style={{ filter: 'brightness(0.6)' }}
              src="/static/assets/slideshow/tacoplatter.jpg" 
              alt={promo.name}
              width={1920}
              height={1080}
            />
            <Carousel.Caption className="pb-5">
              <h3 className="text-3xl font-bold mb-2 text-amber-400">{promo.name}</h3>
              <p className="text-xl text-white mb-3">{promo.description}</p>
               {promo.promo_code && (
                   <div className="inline-block bg-amber-400 text-black font-bold px-4 py-2 rounded-lg shadow-lg">
                       Use Code: {promo.promo_code}
                   </div>
               )}
            </Carousel.Caption>
          </Carousel.Item>
      ))}
      
      <Carousel.Item interval={3000}>
        <Image
          className="carouselImage"
          src="/static/assets/slideshow/tacoplatter.jpg"
          alt="First slide"
          width={1920}
          height={1080}
        />
        <Carousel.Caption>
          <h3>Delicious Tacos</h3>
        </Carousel.Caption>
      </Carousel.Item>
      <Carousel.Item interval={3000}>
        <Image
          className="carouselImage"
          src="/static/assets/slideshow/ingredients.jpg"
          alt="Second slide"
          width={1920}
          height={1080}
        />
        <Carousel.Caption>
          <h3>Fresh Ingredients</h3>
        </Carousel.Caption>
      </Carousel.Item>
      <Carousel.Item interval={3000}>
        <Image
          className="carouselImage"
          src="/static/assets/slideshow/interior.jpg"
          alt="Third slide"
          width={1920}
          height={1080}
        />
        <Carousel.Caption>
          <h3>Clean Locations</h3>
        </Carousel.Caption>
      </Carousel.Item>
      <Carousel.Item interval={3000}>
        <Image
          className="carouselImage"
          src="/static/assets/slideshow/beanplatter.jpg"
          alt="Third slide"
          width={1920}
          height={1080}
        />
        <Carousel.Caption>
          <h3>Authentic Cuisine</h3>
        </Carousel.Caption>
      </Carousel.Item>
    </Carousel>
  );
}

export default Slideshow;

