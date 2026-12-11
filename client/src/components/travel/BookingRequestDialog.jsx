import { useState } from 'react';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

function today() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

export default function BookingRequestDialog({ hotelName }) {
  const [open, setOpen] = useState(false);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState('2');
  const [message, setMessage] = useState('');

  function openDialog() {
    setMessage('');
    setOpen(true);
  }

  function submitDemoRequest(event) {
    event.preventDefault();
    if (checkOut <= checkIn) {
      setMessage('Choose a check-out date after check-in.');
      return;
    }
    setMessage('Demo only. No booking request or payment has been sent.');
  }

  return (
    <>
      <Button type="button" onClick={openDialog}>Request a booking</Button>
      <Modal
        open={open}
        eyebrow="Demo preview"
        title="Request a stay"
        onClose={() => setOpen(false)}
      >
        <p className="booking-dialog__hotel">{hotelName}</p>
        <p className="booking-dialog__notice">This is a preview only. No reservation or payment will be made.</p>
        <form className="booking-dialog__form" onSubmit={submitDemoRequest}>
          <label>
            <span>Check-in</span>
            <input required type="date" min={today()} value={checkIn} onChange={(event) => setCheckIn(event.target.value)} />
          </label>
          <label>
            <span>Check-out</span>
            <input required type="date" min={checkIn || today()} value={checkOut} onChange={(event) => setCheckOut(event.target.value)} />
          </label>
          <label className="booking-dialog__guests">
            <span>Guests</span>
            <input required type="number" min="1" max="20" value={guests} onChange={(event) => setGuests(event.target.value)} />
          </label>
          <Button type="submit">Preview request</Button>
        </form>
        {message && <p className="booking-dialog__message" role="status">{message}</p>}
      </Modal>
    </>
  );
}
