import React from "react";
import { Modal } from "react-bootstrap";
import { MapPin } from "iconoir-react";
import Button from "../Button";
import { useLocationSelection } from "@zorgo-website-core";
import type { Location } from "@zorgo/universal/interfaces";

interface LocationPopupProps {
  show: boolean;
  onClose: () => void;
}

const LocationPopup: React.FC<LocationPopupProps> = ({ show, onClose }) => {
  const { locations, setSelectedLocation } = useLocationSelection(false);

  // Debug logging
  React.useEffect(() => {
    if (show) {
      console.log("[LocationPopup] Modal shown, locations:", locations);
      console.log("[LocationPopup] Locations count:", locations.length);
    }
  }, [show, locations]);

  return (
    <Modal
      show={show}
      onHide={onClose}
      backdrop="static" // Prevent closing by clicking outside
      keyboard={false} // Prevent closing by pressing the "Escape" key
      centered
      style={{ zIndex: 10000 }}
      contentClassName=""
    >
      <Modal.Header>
        <div className="font-bold text-2xl text-center w-full">
          Select Location
        </div>
        <MapPin className="cart" width={32} height={32} strokeWidth={2} />
      </Modal.Header>
      <Modal.Body>
        <div className="flex flex-col space-y-2">
          {locations.map((location: Location, index: number) => {
            return (
              <Button
                key={index}
                variant="red"
                onClick={() => {
                  setSelectedLocation(location);
                  onClose();
                }}
              >
                <div className="align-items-center justify-content-center p-2 text-sm lg:text-lg">
                  {location.name}
                </div>
              </Button>
            );
          })}
        </div>
      </Modal.Body>
    </Modal>
  );
};

export default LocationPopup;
