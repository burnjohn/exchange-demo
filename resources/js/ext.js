import _ from 'lodash';
import Popper from 'popper.js';

window._ = _;
window.Popper = Popper;

/**
 * Pinia stores call the global axios instance (window.axios).
 */
import axios from "axios";
window.axios = axios;
