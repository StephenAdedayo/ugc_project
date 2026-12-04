import Navbar from './components/Navbar';
import Home from './pages/Home';
import SoftBackdrop from './components/SoftBackdrop';
import Footer from './components/Footer';
import LenisScroll from './components/lenis';
import { Route, Routes } from 'react-router-dom';
import Result from './pages/Result';
import Community from './pages/Community';
import MyGenerations from './pages/MyGenerations';
import Generator from './pages/Generator';
import Plans from './pages/Plans';
import Features from './components/Features';
import Loading from './pages/Loading';
import { Toaster } from 'react-hot-toast';

function App() {
	return (
		<>
			<SoftBackdrop />
			<LenisScroll />
			<Navbar />
			<Toaster toastOptions={{style : {backgroundColor : '#333', color : '#fff'}}}/>
			<Routes>
             <Route path='/' element={<Home />}></Route>			
             <Route path='/result/:projectId' element={<Result />}></Route>			
             <Route path='/community' element={<Community />}></Route>			
             <Route path='/features' element={<Features />}></Route>			
             <Route path='/my-generations' element={<MyGenerations />}></Route>			
             <Route path='/generate' element={<Generator />}></Route>			
             <Route path='/plans' element={<Plans />}></Route>			
             <Route path='/loading' element={<Loading />}></Route>			
             
			</Routes> 
			<Footer />
		</>
	);
}
export default App;